package expo.modules.fitconnectsteptracker

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * Covers the arithmetic that turns the cumulative hardware step counter into credited
 * steps. This is the logic the sensor callback runs; it lives in its own class
 * precisely so it can be reached by a test.
 */
class StepCounterReaderTest {

    @Test
    fun `first reading only establishes a baseline`() {
        val reader = StepCounterReader()
        assertEquals(0, reader.consume(5000f, false))
        assertEquals(5000f, reader.baseline, 0f)
    }

    @Test
    fun `credits the delta since the previous reading`() {
        val reader = StepCounterReader()
        reader.consume(5000f, false)
        assertEquals(12, reader.consume(5012f, false))
    }

    @Test
    fun `a batched event credits every step it carries`() {
        // Regression: the original code credited exactly one step per callback, which
        // undercounted badly because the sensor batches.
        val reader = StepCounterReader()
        reader.consume(1000f, false)
        assertEquals(137, reader.consume(1137f, false))
    }

    @Test
    fun `no progress credits nothing`() {
        val reader = StepCounterReader()
        reader.consume(5000f, false)
        assertEquals(0, reader.consume(5000f, false))
    }

    @Test
    fun `a counter reset from reboot re-baselines instead of going negative`() {
        val reader = StepCounterReader()
        reader.consume(9000f, false)
        // Device reboots; the counter restarts near zero.
        assertEquals(0, reader.consume(12f, false))
        assertEquals(12f, reader.baseline, 0f)
        // Counting resumes from the new baseline.
        assertEquals(8, reader.consume(20f, false))
    }

    @Test
    fun `a rejected sample credits nothing`() {
        val reader = StepCounterReader()
        reader.consume(100f, false)
        assertEquals(0, reader.consume(150f, true))
    }

    @Test
    fun `a rejected sample does not consume the steps permanently`() {
        // Regression: the baseline used to advance before the anti-cheat check, so
        // steps rejected as "shaking" were discarded forever even once it stopped.
        val reader = StepCounterReader()
        reader.consume(100f, false)

        assertEquals(0, reader.consume(150f, true))   // rejected
        assertEquals(100f, reader.baseline, 0f)        // baseline held

        // Shaking stops: the same 50 steps are now credited rather than lost.
        assertEquals(50, reader.consume(150f, false))
    }

    @Test
    fun `sustained rejection then acceptance credits the whole span once`() {
        val reader = StepCounterReader()
        reader.consume(0f, false)
        reader.consume(10f, true)
        reader.consume(25f, true)
        reader.consume(40f, true)
        assertEquals(40, reader.consume(40f, false))
        // And nothing is double counted afterwards.
        assertEquals(0, reader.consume(40f, false))
    }

    @Test
    fun `fractional sensor values are truncated, not rounded up`() {
        val reader = StepCounterReader()
        reader.consume(0f, false)
        assertEquals(3, reader.consume(3.9f, false))
    }

    @Test
    fun `a long walk accumulates exactly the number of steps taken`() {
        val reader = StepCounterReader()
        reader.consume(0f, false)

        var credited = 0
        for (step in 1..1000) {
            credited += reader.consume(step.toFloat(), false)
        }
        assertEquals(1000, credited)
    }
}
