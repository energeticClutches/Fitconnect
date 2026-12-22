package expo.modules.fitconnectsteptracker

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock

class SensorFusionEngine(
    context: Context,
    private val dbHelper: SQLiteHelper,
    private val onStepsRecorded: () -> Unit
) : SensorEventListener {

    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val stepCounter = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
    private val accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

    // Step-delta arithmetic and cadence maths live in their own classes so they can be
    // unit tested on the JVM; SensorEvent cannot be constructed in a test, so anything
    // left inline in the callback below is unreachable by automated checks.
    private val stepReader = StepCounterReader()
    private val cadenceTracker = CadenceTracker()
    private var lastStepEventAt: Long = 0

    private var lastAccelTime: Long = 0
    private var shakingUntil: Long = 0

    // Body metrics drive stride length and calorie burn. Read at start from the
    // profile captured during onboarding; null until the user has filled it in.
    private var userHeightCm: Double? = null
    private var userWeightKg: Double? = null

    private companion object {
        /**
         * Batch step deliveries for up to a minute. TYPE_STEP_COUNTER keeps counting
         * in hardware while the CPU sleeps, so a report latency lets the sensor FIFO
         * accumulate and wake the application processor once a minute instead of on
         * every step. No steps are lost, because the counter is cumulative.
         */
        const val STEP_BATCH_LATENCY_US = 60_000_000

        /**
         * Deliberate shaking peaks far higher than running. A hard hand-shake exceeds
         * 60 m/s^2, whereas a running foot-strike commonly reaches 30-50 m/s^2. The
         * previous threshold of 25 sat BELOW normal running, so the anti-cheat
         * rejected genuine running steps.
         */
        const val SHAKE_MAGNITUDE_THRESHOLD = 60.0

        /** How long a detected shake keeps suppressing step credit. */
        const val SHAKE_HOLD_MS = 1_000L
    }

    fun start() {
        refreshBodyMetrics()

        stepCounter?.let {
            sensorManager.registerListener(
                this, it, SensorManager.SENSOR_DELAY_NORMAL, STEP_BATCH_LATENCY_US
            )
        }
        // The accelerometer exists solely for the anti-cheat heuristic, so it runs at
        // the slowest practical rate and is batched too. It is the only continuously
        // sampled sensor here and therefore the dominant battery cost of tracking.
        accelerometer?.let {
            sensorManager.registerListener(
                this, it, SensorManager.SENSOR_DELAY_UI, STEP_BATCH_LATENCY_US
            )
        }
    }

    fun stop() {
        sensorManager.unregisterListener(this)
    }

    /** Re-reads body metrics, e.g. after the user updates their profile. */
    fun refreshBodyMetrics() {
        val metrics = dbHelper.getUserBodyMetrics()
        userHeightCm = metrics?.first
        userWeightKg = metrics?.second
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event == null) return

        when (event.sensor.type) {
            Sensor.TYPE_ACCELEROMETER -> processAccelerometer(event)
            Sensor.TYPE_STEP_COUNTER -> processStepCounter(event)
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

    private fun processAccelerometer(event: SensorEvent) {
        val x = event.values[0]
        val y = event.values[1]
        val z = event.values[2]

        val magnitude = Math.sqrt((x * x + y * y + z * z).toDouble())
        if (magnitude <= SHAKE_MAGNITUDE_THRESHOLD) return

        val now = SystemClock.elapsedRealtime()
        // Two violent samples in quick succession indicate sustained oscillation,
        // rather than a single jolt from setting the phone down.
        if (now - lastAccelTime < 200) {
            shakingUntil = now + SHAKE_HOLD_MS
        }
        lastAccelTime = now
    }

    private fun isShaking(): Boolean = SystemClock.elapsedRealtime() < shakingUntil

    private fun processStepCounter(event: SensorEvent) {
        val totalSteps = event.values[0]
        val now = System.currentTimeMillis()
        val rejected = isShaking()

        val newSteps = stepReader.consume(totalSteps, rejected)

        if (newSteps <= 0) {
            // Either a baseline/reset/idle reading, or the anti-cheat rejected it. A
            // rejected sample is recorded for auditing but credits nothing, and the
            // reader deliberately keeps its baseline so the steps can be re-evaluated.
            if (rejected) {
                dbHelper.logRejectedSample(20, "TYPE_STEP_COUNTER", "SHAKING")
            }
            if (lastStepEventAt == 0L) lastStepEventAt = now
            return
        }

        val intervalMs = now - lastStepEventAt
        lastStepEventAt = now

        cadenceTracker.record(now, newSteps, intervalMs)

        val cadence = cadenceTracker.cadence()
        val activityType = classifyActivity(cadence)
        val confidence = if (activityType == "STATIONARY") 50 else 98

        dbHelper.recordSteps(newSteps, confidence, "TYPE_STEP_COUNTER", activityType)

        val strideMeters = calculateDynamicStride(cadence)
        val caloriesPerStep = calculateCalorieBurn(cadence, strideMeters)

        dbHelper.updateSessionDistanceAndCalories(strideMeters * newSteps, caloriesPerStep * newSteps)
        onStepsRecorded()
    }

    private fun classifyActivity(cadence: Int): String {
        return when {
            cadence < 40 -> "STATIONARY"
            cadence < 130 -> "WALKING"
            else -> "RUNNING"
        }
    }

    private fun calculateDynamicStride(cadence: Int): Double {
        // Population-average fallback only while the profile is empty.
        val heightCm = userHeightCm ?: 170.0
        val baseStride = (heightCm * 0.413) / 100.0 // Walking stride in meters
        return if (cadence > 130) baseStride * 1.5 else baseStride
    }

    private fun calculateCalorieBurn(cadence: Int, strideMeters: Double): Double {
        if (cadence <= 0) return 0.0
        val weightKg = userWeightKg ?: 70.0

        // Simplified Metabolic Equivalent of Task (MET) model.
        val speedMps = (cadence / 60.0) * strideMeters
        val met = if (speedMps > 2.5) 8.0 else 3.5

        val caloriesPerMin = (met * weightKg * 3.5) / 200.0
        return caloriesPerMin / cadence
    }
}
