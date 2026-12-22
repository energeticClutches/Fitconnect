package expo.modules.fitconnectsteptracker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED && intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return

        // The permission can only be granted from inside the app, so stand down until then.
        if (!StepPermission.granted(context)) {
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
            Log.e("FitConnectNative", "Could not start tracking: ${e.message}")
        }
    }
}
