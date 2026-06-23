package expo.modules.fitconnectsteptracker

import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FitconnectStepTrackerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FitconnectStepTracker")

    Function("startTracking") {
      val context = appContext.reactContext ?: return@Function
      val serviceIntent = Intent(context, StepTrackingService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(serviceIntent)
      } else {
        context.startService(serviceIntent)
      }
    }

    Function("stopTracking") {
      val context = appContext.reactContext ?: return@Function
      val serviceIntent = Intent(context, StepTrackingService::class.java)
      context.stopService(serviceIntent)
    }
  }
}
