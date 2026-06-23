package expo.modules.fitconnectsteptracker

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock

class SensorFusionEngine(private val context: Context, private val dbHelper: SQLiteHelper) : SensorEventListener {

    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val stepCounter = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
    private val accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

    private var initialStepCount = -1f
    private var lastAccelTime: Long = 0
    private var isShaking = false
    
    // Cadence & Calculation
    private var stepTimestamps = mutableListOf<Long>()
    private val userHeightCm = 175.0 // Default, would be loaded from DB
    private val userWeightKg = 75.0

    fun start() {
        stepCounter?.let {
            sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL)
        }
        accelerometer?.let {
            sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL)
        }
    }

    fun stop() {
        sensorManager.unregisterListener(this)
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
        
        // Basic anti-cheat: if magnitude is wildly oscillating > 25 m/s^2 without walking rhythm, flag as shake
        if (magnitude > 25.0) {
            val now = SystemClock.elapsedRealtime()
            if (now - lastAccelTime < 200) {
                isShaking = true
            }
            lastAccelTime = now
        } else {
            isShaking = false
        }
    }

    private fun processStepCounter(event: SensorEvent) {
        val totalSteps = event.values[0]
        
        if (initialStepCount < 0) {
            initialStepCount = totalSteps
            return
        }

        // Tier 2: Validation
        if (isShaking) {
            // Anti-cheat triggered: phone is being violently shaken, ignore step counter increment
            dbHelper.logStepEvent(20, "TYPE_STEP_COUNTER", "SHAKING")
            return
        }

        // Validated Step
        val now = System.currentTimeMillis()
        stepTimestamps.add(now)
        
        // Keep last 10 steps to calculate cadence
        if (stepTimestamps.size > 10) {
            stepTimestamps.removeAt(0)
        }

        val cadence = calculateCadence()
        val activityType = classifyActivity(cadence)
        val confidence = if (activityType == "STATIONARY") 50 else 98

        dbHelper.logStepEvent(confidence, "TYPE_STEP_COUNTER", activityType)

        // Dynamic Stride & Calorie Calculation
        val strideMeters = calculateDynamicStride(cadence)
        val calories = calculateCalorieBurn(cadence, strideMeters)

        dbHelper.updateSessionDistanceAndCalories(strideMeters, calories)
    }

    private fun calculateCadence(): Int {
        if (stepTimestamps.size < 2) return 0
        val durationSecs = (stepTimestamps.last() - stepTimestamps.first()) / 1000.0
        if (durationSecs == 0.0) return 0
        return ((stepTimestamps.size / durationSecs) * 60).toInt()
    }

    private fun classifyActivity(cadence: Int): String {
        return when {
            cadence < 40 -> "STATIONARY"
            cadence < 130 -> "WALKING"
            else -> "RUNNING"
        }
    }

    private fun calculateDynamicStride(cadence: Int): Double {
        val baseStride = (userHeightCm * 0.413) / 100.0 // Default walking stride in meters
        return if (cadence > 130) {
            baseStride * 1.5 // Running stride multiplier
        } else {
            baseStride
        }
    }

    private fun calculateCalorieBurn(cadence: Int, strideMeters: Double): Double {
        // Very simplified Metabolic Equivalent of Task (MET) formula
        val speedMps = (cadence / 60.0) * strideMeters
        val met = if (speedMps > 2.5) 8.0 else 3.5 
        
        // Calories per step = (MET * Weight in kg * 3.5 / 200) / steps per minute
        val caloriesPerMin = (met * userWeightKg * 3.5) / 200.0
        return if (cadence > 0) caloriesPerMin / cadence else 0.0
    }
}
