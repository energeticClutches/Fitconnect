package expo.modules.fitconnectsteptracker

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FitconnectStepTrackerModule : Module() {

  /**
   * ACTIVITY_RECOGNITION is a runtime ("dangerous") permission from Android 10 (API 29).
   * Declaring it in the manifest is not enough: without the grant, TYPE_STEP_COUNTER
   * silently delivers no events, and from Android 14 starting a `health` foreground
   * service without it throws a SecurityException that takes the app down.
   */
  private fun hasActivityRecognitionPermission(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return true
    return ContextCompat.checkSelfPermission(
      context,
      Manifest.permission.ACTIVITY_RECOGNITION
    ) == PackageManager.PERMISSION_GRANTED
  }

  private fun startService(context: Context) {
    val serviceIntent = Intent(context, StepTrackingService::class.java)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.startForegroundService(serviceIntent)
    } else {
      context.startService(serviceIntent)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("FitconnectStepTracker")

    Function("hasPermission") {
      val context = appContext.reactContext ?: return@Function false
      hasActivityRecognitionPermission(context)
    }

    AsyncFunction("requestPermissionAsync") { promise: expo.modules.kotlin.Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      if (hasActivityRecognitionPermission(context)) {
        promise.resolve(true)
        return@AsyncFunction
      }
      // POST_NOTIFICATIONS is requested alongside it on Android 13+: the foreground
      // service's ongoing notification is otherwise silently suppressed, leaving the
      // user with no indication that background tracking is running. Only
      // ACTIVITY_RECOGNITION gates tracking, so the result below ignores the
      // notification grant.
      val requested = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        arrayOf(Manifest.permission.ACTIVITY_RECOGNITION, Manifest.permission.POST_NOTIFICATIONS)
      } else {
        arrayOf(Manifest.permission.ACTIVITY_RECOGNITION)
      }

      Permissions.askForPermissionsWithPermissionsManager(
        appContext.permissions,
        object : expo.modules.kotlin.Promise {
          override fun resolve(value: Any?) {
            promise.resolve(hasActivityRecognitionPermission(context))
          }
          override fun reject(code: String?, message: String?, cause: Throwable?) {
            promise.resolve(false)
          }
        },
        *requested
      )
    }

    /**
     * Starts background tracking. Returns false (rather than throwing or crashing)
     * when the permission has not been granted, so the JS layer can decide whether
     * to prompt.
     */
    Function("startTracking") {
      val context = appContext.reactContext ?: return@Function false
      if (!hasActivityRecognitionPermission(context)) {
        return@Function false
      }
      startService(context)
      true
    }

    Function("stopTracking") {
      // No bare `return@Function` here: the Function builder types the lambda's
      // result as Any?, so a valueless return fails to compile.
      appContext.reactContext?.let { context ->
        context.stopService(Intent(context, StepTrackingService::class.java))
      }
    }
  }
}
