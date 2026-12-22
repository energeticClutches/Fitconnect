package expo.modules.fitconnectsteptracker

import android.Manifest
import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FitconnectStepTrackerModule : Module() {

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
      StepPermission.granted(context)
    }

    AsyncFunction("requestPermissionAsync") { promise: expo.modules.kotlin.Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      if (StepPermission.granted(context)) {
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
            promise.resolve(StepPermission.granted(context))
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
      if (!StepPermission.granted(context)) {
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

    /** Whether the end-of-rest alert may fire on the second. Android 14 leaves this off for new installs. */
    Function("canUseExactAlarms") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return@Function true
      appContext.reactContext?.getSystemService(AlarmManager::class.java)?.canScheduleExactAlarms() ?: false
    }

    /** Opens the system page where exact alarms are allowed for this app. */
    Function("openExactAlarmSettings") {
      val context = appContext.reactContext
      if (context != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        context.startActivity(
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
    }

    /** Redraws the home-screen widget after the goal or the data changed inside the app. */
    Function("refreshWidget") {
      appContext.reactContext?.let { StepsWidget.requestRefresh(it) }
    }
  }
}
