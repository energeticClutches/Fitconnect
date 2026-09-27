package expo.modules.fitconnectsteptracker

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.content.ContextCompat

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return

        // ACTIVITY_RECOGNITION is a runtime permission on API 29+. Starting the
        // `health` foreground service without it throws a SecurityException on
        // Android 14+, which would crash the app on every boot. The user can only
        // grant it from inside the app, so simply stand down until then.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACTIVITY_RECOGNITION)
            != PackageManager.PERMISSION_GRANTED
        ) {
            Log.i("FitConnectNative", "Skipping boot start: activity recognition permission not granted.")
            return
        }

        val serviceIntent = Intent(context, StepTrackingService::class.java)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent)
            } else {
                context.startService(serviceIntent)
            }
        } catch (e: Exception) {
            // e.g. ForegroundServiceStartNotAllowedException under background restrictions.
            Log.e("FitConnectNative", "Could not start tracking on boot: ${e.message}")
        }
    }
}
