package expo.modules.fitconnectsteptracker

/** Today's total and the goal it is measured against. */
data class StepsToday(val steps: Int, val goal: Int) {
    /** 0 to 100. A goal of zero or less cannot be progressed towards, so it reads as empty. */
    val percent: Int
        get() = if (goal <= 0) 0 else (steps.toLong() * 100 / goal).coerceIn(0, 100).toInt()
}
