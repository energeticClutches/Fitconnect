// Re-export the native module. On web, it will be resolved to FitconnectStepTrackerModule.web.ts
// and on native platforms to FitconnectStepTrackerModule.ts
export { default } from './src/FitconnectStepTrackerModule';
export * from './src/FitconnectStepTracker.types';
