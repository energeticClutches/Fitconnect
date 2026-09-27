package expo.modules.fitconnectsteptracker

/**
 * Turns the cumulative `TYPE_STEP_COUNTER` reading into a per-event step delta.
 *
 * The hardware counter reports steps since the last device boot, not steps since the
 * last callback, and it batches — one event can carry many steps. Treating each event
 * as a single step (as this originally did) undercounts badly.
 *
 * Extracted from [SensorFusionEngine] so the arithmetic can be unit tested on the JVM:
 * `SensorEvent` cannot be constructed in a test, so logic left inline in the sensor
 * callback is unreachable by any automated check.
 */
class StepCounterReader {

    /** Cumulative value of the last *credited* reading, or -1 before the first one. */
    private var lastStepCount = -1f

    /** Exposed for assertions and diagnostics. */
    val baseline: Float
        get() = lastStepCount

    /**
     * Returns how many newly taken steps this reading represents.
     *
     * Returns 0 — and credits nothing — when:
     *  - this is the first reading (it only establishes the baseline),
     *  - the counter went backwards, which means the device rebooted,
     *  - no progress has been made since the last reading.
     *
     * When [isRejected] is true (the anti-cheat believes the phone was being shaken)
     * the baseline is deliberately left where it is. Advancing it would consume those
     * steps permanently, so they could never be credited once the shaking stopped;
     * leaving it lets the next reading re-evaluate them.
     *
     * @param cumulative the sensor's since-boot total
     * @param isRejected whether this sample failed validation
     */
    fun consume(cumulative: Float, isRejected: Boolean): Int {
        if (lastStepCount < 0f) {
            lastStepCount = cumulative
            return 0
        }

        if (cumulative < lastStepCount) {
            // Counter reset on reboot: re-baseline rather than record a negative delta.
            lastStepCount = cumulative
            return 0
        }

        val delta = (cumulative - lastStepCount).toInt()
        if (delta <= 0) return 0

        if (isRejected) return 0

        lastStepCount = cumulative
        return delta
    }
}
