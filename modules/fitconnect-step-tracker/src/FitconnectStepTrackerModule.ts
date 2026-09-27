import { NativeModule, requireNativeModule } from 'expo';

declare class FitconnectStepTrackerModule extends NativeModule {
  /** True when ACTIVITY_RECOGNITION is granted (always true below Android 10). */
  hasPermission(): boolean;
  /** Prompts for ACTIVITY_RECOGNITION. Resolves to the resulting grant state. */
  requestPermissionAsync(): Promise<boolean>;
  /** Starts the background service. Returns false when the permission is missing. */
  startTracking(): boolean;
  stopTracking(): void;
}

export default requireNativeModule<FitconnectStepTrackerModule>('FitconnectStepTracker');
