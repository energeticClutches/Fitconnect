package expo.modules.fitconnectsteptracker

import org.junit.Assert.assertEquals
import org.junit.Test

class StepsTodayTest {
    @Test fun `progress is a share of the goal`() = assertEquals(62, StepsToday(6_240, 10_000).percent)

    @Test fun `progress stops at full`() = assertEquals(100, StepsToday(25_000, 10_000).percent)

    @Test fun `a missing goal reads as empty`() = assertEquals(0, StepsToday(500, 0).percent)

    @Test fun `very large counts do not overflow`() = assertEquals(100, StepsToday(Int.MAX_VALUE, Int.MAX_VALUE).percent)
}
