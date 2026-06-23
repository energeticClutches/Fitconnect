package expo.modules.fitconnectsteptracker

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.util.Log

class SQLiteHelper(context: Context) : SQLiteOpenHelper(context, "fitconnect.db", null, 1) {

    override fun onCreate(db: SQLiteDatabase) {
        // Handled by React Native
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Handled by React Native
    }

    fun logStepEvent(confidence: Int, source: String, activityType: String) {
        try {
            val db = writableDatabase
            val stmt = db.compileStatement("INSERT INTO StepEvents (confidence, sensor_source, activity_type) VALUES (?, ?, ?)")
            stmt.bindLong(1, confidence.toLong())
            stmt.bindString(2, source)
            stmt.bindString(3, activityType)
            stmt.executeInsert()
            stmt.close()
            Log.d("FitConnectNative", "Logged native step: $activityType ($confidence%)")
            
            // Also increment daily step count safely
            db.execSQL("""
                INSERT INTO DailySteps (date, steps, distance, calories, active_minutes)
                VALUES (date('now', 'localtime'), 1, 0, 0, 0)
                ON CONFLICT(date) DO UPDATE SET steps = steps + 1;
            """)
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Error logging step: ${e.message}")
        }
    }
    
    fun updateSessionDistanceAndCalories(strideMeters: Double, calories: Double) {
        try {
            val db = writableDatabase
            db.execSQL("""
                UPDATE DailySteps 
                SET distance = distance + $strideMeters,
                    calories = calories + $calories
                WHERE date = date('now', 'localtime');
            """)
        } catch (e: Exception) {
            Log.e("FitConnectNative", "Error updating aggregates: ${e.message}")
        }
    }
}
