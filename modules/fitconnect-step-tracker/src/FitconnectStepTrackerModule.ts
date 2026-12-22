import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class FitconnectStepTrackerModule extends NativeModule {
  /** True when ACTIVITY_RECOGNITION is granted (always true below Android 10). */
  hasPermission(): boolean;
  /** Prompts for ACTIVITY_RECOGNITION. Resolves to the resulting grant state. */
  requestPermissionAsync(): Promise<boolean>;
  /** Starts the background service. Returns false when the permission is missing. */
  startTracking(): boolean;
  stopTracking(): void;
}

// The module is Android only. Elsewhere the app must still start, so the missing
// module becomes a tracker that is never permitted and never runs.
const unavailable = {
  hasPermission: () => false,
  requestPermissionAsync: async () => false,
  startTracking: () => false,
  stopTracking: () => {},
} as unknown as FitconnectStepTrackerModule;

export default requireOptionalNativeModule<FitconnectStepTrackerModule>('FitconnectStepTracker') ?? unavailable;
