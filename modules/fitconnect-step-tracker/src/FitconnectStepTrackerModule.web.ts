import { registerWebModule, NativeModule } from 'expo';

// FitconnectStepTrackerModule is not available on the web platform.
class FitconnectStepTrackerModule extends NativeModule<{}> {}

export default registerWebModule(FitconnectStepTrackerModule, 'FitconnectStepTrackerModule');
