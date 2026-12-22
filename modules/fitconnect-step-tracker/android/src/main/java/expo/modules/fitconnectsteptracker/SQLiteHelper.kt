package expo.modules.fitconnectsteptracker

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.util.Log
import java.io.File

/**
 * Direct native access to the app's SQLite database.
 *
 * IMPORTANT: this must open the *same* file expo-sqlite uses on the JS side.
 * expo-sqlite resolves `openDatabaseSync("fitconnect.db")` to
 * `<filesDir>/SQLite/fitconnect.db` (see SQLiteModule's `defaultDatabaseDirectory`),
 * whereas the framework's `SQLiteOpenHelper(context, "fitconnect.db", ...)` resolves
 * to `<dataDir>/databases/fitconnect.db`. This class previously used the latter, so
 * the tracker wrote every step into a separate, empty database that the app could
 * never read -- the step UI always showed zero.
 *
 * The schema is owned by the JS layer (`initDatabase`). If the file or its tables do
 * not exist yet -- e.g. the BootReceiver started the service before the user has ever
 * opened the app -- writes are skipped rather than creating a rival database.
 *
 * Never use this class in the app's own process. The manifest runs everything that does
 * in ":steps", and explains why.
 */
class SQLiteHelper(private val context: Context) {

    private var db: SQLiteDatabase? = null

    /** Whether StepEvents has its `steps` column. The JS layer adds it on the first launch after an update. */
    private var countsPerEvent = false

    private fun databaseFile(): File = File(context.filesDir, "SQLite/fitconnect.db")

    /** Returns an open, writable connection, or null if the JS layer has not created the DB yet. */
    private fun openDatabase(): SQLiteDatabase? {
        db?.let { if (it.isOpen) return it }

        val file = databaseFile()
        if (!file.exists()) {
            Log.w("FitConnectNative", "Database not initialised yet; skipping write until the app has launched once.")
            return null
        }

        return try {
            // The app keeps the file in WAL mode. Without this flag Android switches it back.
            val flags = SQLiteDatabase.OPEN_READWRITE or SQLiteDatabase.ENABLE_WRITE_AHEAD_LOGGING
            SQLiteDatabase.openDatabase(file.path, null, flags).also { db = it }
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Could not open database: ${e.message}")
            null
        }
    }

    fun close() {
        try { db?.close() } catch (_: Exception) {}
        db = null
        countsPerEvent = false
    }

    private fun insertEvent(database: SQLiteDatabase, stepCount: Int, confidence: Int, source: String, activityType: String) {
        // This service can start at boot, before the updated app has migrated its tables.
        if (!countsPerEvent) {
            countsPerEvent = database.rawQuery("PRAGMA table_info(StepEvents)", null).use { cursor ->
                generateSequence { if (cursor.moveToNext()) cursor.getString(1) else null }.any { it == "steps" }
            }
        }
        if (countsPerEvent) {
            database.execSQL(
                "INSERT INTO StepEvents (confidence, sensor_source, activity_type, steps) VALUES (?, ?, ?, ?)",
                arrayOf<Any>(confidence, source, activityType, stepCount)
            )
        } else {
            database.execSQL(
                "INSERT INTO StepEvents (confidence, sensor_source, activity_type) VALUES (?, ?, ?)",
                arrayOf<Any>(confidence, source, activityType)
            )
        }
    }

    /** Today's steps and the current goal, or an empty day while the app has never been set up. */
    fun today(): StepsToday {
        val database = openDatabase() ?: return StepsToday(0, DEFAULT_GOAL)
        return try {
            val steps = readInt(database, "SELECT steps FROM DailySteps WHERE date = date('now', 'localtime')") ?: 0
            val goal = readInt(database, "SELECT daily_step_goal FROM UserStats ORDER BY logged_at DESC LIMIT 1") ?: DEFAULT_GOAL
            StepsToday(steps, if (goal > 0) goal else DEFAULT_GOAL)
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Could not read today's steps: ${e.message}")
            StepsToday(0, DEFAULT_GOAL)
        }
    }

    private fun readInt(database: SQLiteDatabase, sql: String): Int? =
        database.rawQuery(sql, null).use { if (it.moveToFirst() && !it.isNull(0)) it.getInt(0) else null }

    private companion object {
        const val DEFAULT_GOAL = 10_000
    }

    /**
     * Records [stepCount] validated steps in a single transaction.
     *
     * The hardware step counter is cumulative and may batch several steps into one
     * event, so callers pass the delta rather than assuming one step per callback.
     */
    fun recordSteps(stepCount: Int, confidence: Int, source: String, activityType: String) {
        if (stepCount <= 0) return
        val database = openDatabase() ?: return

        try {
            database.beginTransaction()

            insertEvent(database, stepCount, confidence, source, activityType)

            // DailySteps is keyed by the LOCAL calendar day, matching what the JS
            // layer queries with. Do not switch this to UTC.
            database.execSQL(
                """
                INSERT INTO DailySteps (date, steps, distance, calories, active_minutes)
                VALUES (date('now', 'localtime'), ?, 0, 0, 0)
                ON CONFLICT(date) DO UPDATE SET steps = steps + ?;
                """.trimIndent(),
                arrayOf<Any>(stepCount, stepCount)
            )

            creditActiveMinute(database, activityType)

            database.setTransactionSuccessful()
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Error recording steps: ${e.message}")
        } finally {
            try { database.endTransaction() } catch (_: Exception) {}
        }
    }

    /**
     * Credits one active minute the first time motion is recorded within a given
     * local clock-minute. "Active minutes" is the count of distinct minutes the user
     * spent in motion on that calendar day -- the Footsteps tile labels it
     * "In motion today" -- so a minute counts once no matter how many steps land in it.
     *
     * Three properties come from doing this as a single conditional UPDATE that keeps
     * its cursor (last_active_minute) in the row itself rather than in service memory:
     *
     *  - Idempotent: the guard means repeated calls inside the same minute cannot
     *    double count, so a rapid burst of step events credits one minute.
     *  - Restart-safe: the tracking service is START_STICKY and may be recreated at
     *    any time. Because the cursor is persisted, a restart mid-minute resumes
     *    rather than re-crediting.
     *  - Day-correct: DailySteps is keyed by the local date, so a new day starts from
     *    a fresh row with active_minutes = 0 and a null cursor. Yesterday's total is
     *    never inherited, and the minute cannot be credited to the wrong day.
     *
     * STATIONARY samples are excluded: those are steps the fusion engine believes
     * were not real movement, so they must not inflate time in motion.
     *
     * Runs inside the caller's transaction, adding no extra write beyond the one
     * step-recording transaction, and at most one UPDATE per minute of activity.
     */
    private fun creditActiveMinute(database: SQLiteDatabase, activityType: String) {
        if (activityType == "STATIONARY" || activityType == "SHAKING") return

        database.execSQL(
            """
            UPDATE DailySteps
            SET active_minutes = active_minutes + 1,
                last_active_minute = strftime('%Y-%m-%d %H:%M', 'now', 'localtime')
            WHERE date = date('now', 'localtime')
              AND (
                last_active_minute IS NULL
                OR last_active_minute <> strftime('%Y-%m-%d %H:%M', 'now', 'localtime')
              );
            """.trimIndent()
        )
    }

    /** Logs a rejected (anti-cheat) sample without incrementing the daily total. */
    fun logRejectedSample(confidence: Int, source: String, activityType: String) {
        val database = openDatabase() ?: return
        try {
            insertEvent(database, 0, confidence, source, activityType)
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Error logging rejected sample: ${e.message}")
        }
    }

    /**
     * The user's most recently logged height (cm) and weight (kg), or null when the
     * profile has not been filled in yet.
     *
     * Stride length and calorie burn are derived from these. The engine previously
     * hardcoded 175cm/75kg with a "would be loaded from DB" note, so distance and
     * calorie figures were wrong for every user who is not exactly that size --
     * despite the app collecting both values during onboarding.
     */
    fun getUserBodyMetrics(): Pair<Double, Double>? {
        val database = openDatabase() ?: return null
        return try {
            database.rawQuery(
                "SELECT height, weight FROM UserStats ORDER BY logged_at DESC LIMIT 1",
                null
            ).use { cursor ->
                if (!cursor.moveToFirst()) return null
                val height = cursor.getDouble(0)
                val weight = cursor.getDouble(1)
                if (height <= 0.0 || weight <= 0.0) null else Pair(height, weight)
            }
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Could not read body metrics: ${e.message}")
            null
        }
    }

    fun updateSessionDistanceAndCalories(strideMeters: Double, calories: Double) {
        // Guard against NaN/Infinity reaching SQL from the cadence maths.
        if (!strideMeters.isFinite() || !calories.isFinite()) return
        val database = openDatabase() ?: return

        try {
            database.execSQL(
                """
                UPDATE DailySteps
                SET distance = distance + ?,
                    calories = calories + ?
                WHERE date = date('now', 'localtime');
                """.trimIndent(),
                arrayOf<Any>(strideMeters, calories)
            )
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Error updating aggregates: ${e.message}")
        }
    }
}
