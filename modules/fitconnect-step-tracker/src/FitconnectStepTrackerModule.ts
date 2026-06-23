import { NativeModule, requireNativeModule } from 'expo';

declare class FitconnectStepTrackerModule extends NativeModule {
  startTracking(): void;
  stopTracking(): void;
}

let module: FitconnectStepTrackerModule;
try {
  module = requireNativeModule<FitconnectStepTrackerModule>('FitconnectStepTracker');
} catch (error) {
  console.warn("FitconnectStepTracker native module not found. Background step tracking will not work in Expo Go. You must compile the app using 'npx expo run:android' to test this feature.");
  
  // Provide a mock implementation to prevent the app from crashing in Expo Go
  module = {
    startTracking: () => console.log('Mock: startTracking called'),
    stopTracking: () => console.log('Mock: stopTracking called'),
  } as unknown as FitconnectStepTrackerModule;
}

export default module;
