package expo.modules.fitconnectsteptracker

/**
 * Rolling steps-per-minute over the most recent steps.
 *
 * Cadence drives activity classification (stationary / walking / running), which in
 * turn drives stride length and calorie burn, so getting it wrong silently corrupts
 * three downstream figures.
 *
 * The subtlety is batching: a single sensor event can deliver many steps that were
 * actually taken over the preceding interval. Stamping each of those steps with the
 * same instant collapses the window duration to zero, which reports a cadence of 0,
 * classifies everything as STATIONARY and leaves calories at 0 forever. The window is
 * therefore measured between sample *timestamps*, with each sample carrying its own
 * step count.
 *
 * Extracted from [SensorFusionEngine] so it can be unit tested on the JVM.
 */
class CadenceTracker(private val windowSteps: Int = DEFAULT_WINDOW_STEPS) {

    private companion object {
        const val DEFAULT_WINDOW_STEPS = 10
    }

    private val samples = ArrayDeque<Sample>()

    private data class Sample(val timestampMs: Long, val steps: Int)

    /** Number of retained samples. Exposed for assertions. */
    val sampleCount: Int
        get() = samples.size

    /**
     * Records [steps] steps observed at [timestampMs].
     *
     * @param intervalMs time since the previous reading; non-positive intervals are
     *   ignored because they carry no usable timing information.
     */
    fun record(timestampMs: Long, steps: Int, intervalMs: Long) {
        if (steps <= 0 || intervalMs <= 0) return

        samples.addLast(Sample(timestampMs, steps))

        // Trim to roughly windowSteps, always keeping the opening timestamp so the
        // window still has a measurable duration.
        var total = samples.sumOf { it.steps }
        while (samples.size > 2 && total - samples.first().steps >= windowSteps) {
            total -= samples.removeFirst().steps
        }
    }

    /**
     * Steps per minute across the retained window, or 0 when there is not yet enough
     * information (fewer than two samples, or no elapsed time between them).
     *
     * The opening sample's steps are excluded: they were taken before the window
     * began, so counting them against the window's duration would overstate cadence.
     */
    fun cadence(): Int {
        if (samples.size < 2) return 0

        val durationSecs = (samples.last().timestampMs - samples.first().timestampMs) / 1000.0
        if (durationSecs <= 0.0) return 0

        val stepsInWindow = samples.sumOf { it.steps } - samples.first().steps
        if (stepsInWindow <= 0) return 0

        return ((stepsInWindow / durationSecs) * 60).toInt()
    }

    fun reset() = samples.clear()
}
