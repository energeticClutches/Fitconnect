package expo.modules.fitconnectsteptracker

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class StepTrackingService : Service() {

    private var sensorEngine: SensorFusionEngine? = null
    private var dbHelper: SQLiteHelper? = null

    companion object {
        const val CHANNEL_ID = "FitConnectStepChannel"
        const val NOTIFICATION_ID = 1001
    }

    override fun onCreate() {
        super.onCreate()

        // No wake lock is taken here by design. TYPE_STEP_COUNTER is a low-power
        // hardware sensor that batches events and wakes the CPU to deliver them, so
        // it keeps counting while the device sleeps. Holding an indefinite
        // PARTIAL_WAKE_LOCK (as this service previously did) kept the CPU awake for
        // the entire life of the app and drained the battery for no benefit.

        createNotificationChannel()
        if (Build.VERSION.SDK_INT >= 34) { // Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            startForeground(NOTIFICATION_ID, createNotification(), android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH)
        } else {
            startForeground(NOTIFICATION_ID, createNotification())
        }

        val helper = SQLiteHelper(this)
        dbHelper = helper
        sensorEngine = SensorFusionEngine(this, helper).also { it.start() }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // STICKY ensures the OS automatically restarts the service if it's killed due to memory pressure
        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        sensorEngine?.stop()
        sensorEngine = null
        dbHelper?.close()
        dbHelper = null
    }

    override fun onBind(intent: Intent?): IBinder? {
        return null // Not a bound service
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "FitConnect Step Tracker",
                NotificationManager.IMPORTANCE_LOW // Low importance so it doesn't vibrate constantly
            ).apply {
                description = "Runs in the background to count your steps securely"
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun createNotification(): android.app.Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingIntent = PendingIntent.getActivity(
            this, 0, launchIntent, 
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("FitConnect Active")
            .setContentText("Tracking steps in background")
            .setSmallIcon(android.R.drawable.ic_menu_directions) // Placeholder icon
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build()
    }
}
