package expo.modules.fitconnectsteptracker

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import java.text.NumberFormat

class StepTrackingService : Service() {

    private var sensorEngine: SensorFusionEngine? = null
    private var dbHelper: SQLiteHelper? = null
    private val handler = Handler(Looper.getMainLooper())
    private var showPending = false

    companion object {
        const val CHANNEL_ID = "FitConnectStepChannel"
        const val NOTIFICATION_ID = 1001

        /** Steps arrive in bursts, so one redraw covers everything within this window. */
        const val SHOW_DELAY_MS = 3_000L
    }

    override fun onCreate() {
        super.onCreate()

        // No wake lock is taken here by design. TYPE_STEP_COUNTER is a low-power
        // hardware sensor that batches events and wakes the CPU to deliver them, so
        // it keeps counting while the device sleeps. Holding an indefinite
        // PARTIAL_WAKE_LOCK (as this service previously did) kept the CPU awake for
        // the entire life of the app and drained the battery for no benefit.

        val helper = SQLiteHelper(this)
        dbHelper = helper

        createNotificationChannel()
        if (Build.VERSION.SDK_INT >= 34) { // Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            startForeground(NOTIFICATION_ID, createNotification(), android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH)
        } else {
            startForeground(NOTIFICATION_ID, createNotification())
        }

        sensorEngine = SensorFusionEngine(this, helper, ::showSoon).also { it.start() }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // The app calls start again after the profile or goal changes.
        sensorEngine?.refreshBodyMetrics()
        showSoon()
        // STICKY ensures the OS automatically restarts the service if it's killed due to memory pressure
        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacksAndMessages(null)
        sensorEngine?.stop()
        sensorEngine = null
        dbHelper?.close()
        dbHelper = null
    }

    override fun onBind(intent: Intent?): IBinder? {
        return null // Not a bound service
    }

    /** Brings the notification and the home-screen widget up to date. */
    private fun showSoon() {
        if (showPending) return
        showPending = true
        handler.postDelayed({
            showPending = false
            getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, createNotification())
            StepsWidget.refresh(this)
        }, SHOW_DELAY_MS)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.fitconnect_steps_channel),
                NotificationManager.IMPORTANCE_LOW // Low importance so it doesn't vibrate constantly
            ).apply {
                description = getString(R.string.fitconnect_steps_channel_description)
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

        val today = dbHelper?.today() ?: StepsToday(0, 0)
        val number = NumberFormat.getIntegerInstance()
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(getString(R.string.fitconnect_steps_title, number.format(today.steps)))
            .setContentText(getString(R.string.fitconnect_steps_goal, number.format(today.goal)))
            .setSmallIcon(R.drawable.fitconnect_notification)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build()
    }
}
