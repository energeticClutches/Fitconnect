package expo.modules.fitconnectsteptracker

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat

class StepTrackingService : Service() {

    private lateinit var sensorEngine: SensorFusionEngine
    private lateinit var dbHelper: SQLiteHelper
    private lateinit var wakeLock: PowerManager.WakeLock

    companion object {
        const val CHANNEL_ID = "FitConnectStepChannel"
        const val NOTIFICATION_ID = 1001
    }

    override fun onCreate() {
        super.onCreate()
        
        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = powerManager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "FitConnect::StepTrackingWakeLock")
        wakeLock.acquire()

        createNotificationChannel()
        startForeground(NOTIFICATION_ID, createNotification())

        dbHelper = SQLiteHelper(this)
        sensorEngine = SensorFusionEngine(this, dbHelper)
        sensorEngine.start()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // STICKY ensures the OS automatically restarts the service if it's killed due to memory pressure
        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        sensorEngine.stop()
        if (wakeLock.isHeld) {
            wakeLock.release()
        }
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
