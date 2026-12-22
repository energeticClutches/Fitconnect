package expo.modules.fitconnectsteptracker

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat

/**
 * ACTIVITY_RECOGNITION is a runtime permission from Android 10 (API 29). Without the grant
 * TYPE_STEP_COUNTER silently delivers nothing, and from Android 14 starting a `health`
 * foreground service throws a SecurityException that takes the app down.
 */
object StepPermission {
    fun granted(context: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACTIVITY_RECOGNITION) ==
            PackageManager.PERMISSION_GRANTED
}
