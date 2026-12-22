import { registerWebModule, NativeModule } from 'expo';

/**
 * This module emits no events. `{}` would have expressed that, but as a TypeScript
 * type it accepts any non-nullish value (including `0` and `""`), so it constrains
 * nothing; `Record<never, never>` is the type that actually means "no keys".
 */
type StepTrackerEvents = Record<never, never>;

// Step tracking relies on Android hardware sensors and is unavailable on web.
// The no-op surface mirrors the native one so callers need no platform checks.
class FitconnectStepTrackerModule extends NativeModule<StepTrackerEvents> {
  hasPermission(): boolean {
    return false;
  }
  async requestPermissionAsync(): Promise<boolean> {
    return false;
  }
  startTracking(): boolean {
    return false;
  }
  stopTracking(): void {}
  canUseExactAlarms(): boolean {
    return true;
  }
  openExactAlarmSettings(): void {}
  refreshWidget(): void {}
}

export default registerWebModule(FitconnectStepTrackerModule, 'FitconnectStepTrackerModule');
