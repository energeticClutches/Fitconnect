package expo.modules.fitconnectsteptracker

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Covers cadence, which feeds activity classification, stride length and calorie burn.
 * A wrong cadence silently corrupts all three.
 */
class CadenceTrackerTest {

    @Test
    fun `a single sample cannot establish a cadence`() {
        val tracker = CadenceTracker()
        tracker.record(1_000L, 5, 1_000L)
        assertEquals(0, tracker.cadence())
    }

    @Test
    fun `steady walking reports a plausible cadence`() {
        val tracker = CadenceTracker()
        // 2 steps per second == 120 steps per minute.
        var t = 0L
        repeat(6) {
            t += 1_000L
            tracker.record(t, 2, 1_000L)
        }
        assertEquals(120, tracker.cadence())
    }

    @Test
    fun `batched steps do not collapse the cadence to zero`() {
        // Regression: stamping every step in a batch with the same instant made the
        // window duration zero, reporting cadence 0. Everything was then classified
        // STATIONARY and calorie burn stayed at 0 permanently.
        val tracker = CadenceTracker()
        tracker.record(0L, 60, 60_000L)
        tracker.record(60_000L, 60, 60_000L)

        val cadence = tracker.cadence()
        assertTrue("cadence should be non-zero for batched walking, was $cadence", cadence > 0)
        assertEquals(60, cadence)
    }

    @Test
    fun `running reports a higher cadence than walking`() {
        val walking = CadenceTracker()
        var t = 0L
        repeat(5) { t += 1_000L; walking.record(t, 2, 1_000L) }

        val running = CadenceTracker()
        t = 0L
        repeat(5) { t += 1_000L; running.record(t, 3, 1_000L) }

        assertTrue(running.cadence() > walking.cadence())
    }

    @Test
    fun `non-positive intervals are ignored`() {
        val tracker = CadenceTracker()
        tracker.record(1_000L, 5, 0L)
        tracker.record(1_000L, 5, -50L)
        assertEquals(0, tracker.sampleCount)
        assertEquals(0, tracker.cadence())
    }

    @Test
    fun `zero or negative step counts are ignored`() {
        val tracker = CadenceTracker()
        tracker.record(1_000L, 0, 1_000L)
        tracker.record(2_000L, -3, 1_000L)
        assertEquals(0, tracker.sampleCount)
    }

    @Test
    fun `the window is bounded so old activity stops skewing the result`() {
        val tracker = CadenceTracker(windowSteps = 10)
        var t = 0L
        repeat(50) {
            t += 1_000L
            tracker.record(t, 2, 1_000L)
        }
        // Retains only a handful of samples rather than growing without bound.
        assertTrue("sampleCount was ${tracker.sampleCount}", tracker.sampleCount <= 8)
        // And still reports the current pace.
        assertEquals(120, tracker.cadence())
    }

    @Test
    fun `slowing down lowers the reported cadence`() {
        val tracker = CadenceTracker()
        var t = 0L
        repeat(6) { t += 1_000L; tracker.record(t, 3, 1_000L) }
        val fast = tracker.cadence()

        // Same number of steps, spread over much longer intervals.
        repeat(6) { t += 6_000L; tracker.record(t, 3, 6_000L) }
        val slow = tracker.cadence()

        assertTrue("expected $slow < $fast", slow < fast)
    }

    @Test
    fun `reset clears the window`() {
        val tracker = CadenceTracker()
        tracker.record(1_000L, 5, 1_000L)
        tracker.record(2_000L, 5, 1_000L)
        tracker.reset()
        assertEquals(0, tracker.sampleCount)
        assertEquals(0, tracker.cadence())
    }
}
