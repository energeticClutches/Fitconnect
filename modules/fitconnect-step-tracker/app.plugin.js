const { withAndroidManifest, createRunOncePlugin } = require('@expo/config-plugins');

const withStepTrackerPermissions = (config) => {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;

    // Add Required Permissions
    const permissions = [
      'android.permission.ACTIVITY_RECOGNITION',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_HEALTH',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.WAKE_LOCK'
    ];

    if (!androidManifest.manifest['uses-permission']) {
      androidManifest.manifest['uses-permission'] = [];
    }

    const existingPermissions = androidManifest.manifest['uses-permission'].map((p) => p.$['android:name']);

    permissions.forEach((permission) => {
      if (!existingPermissions.includes(permission)) {
        androidManifest.manifest['uses-permission'].push({
          $: { 'android:name': permission },
        });
      }
    });

    // Add Service and Receiver
    const application = androidManifest.manifest.application[0];
    if (!application.service) {
      application.service = [];
    }
    if (!application.receiver) {
      application.receiver = [];
    }

    // Register StepTrackingService
    const hasService = application.service.some((s) => s.$['android:name'] === '.StepTrackingService');
    if (!hasService) {
      application.service.push({
        $: {
          'android:name': 'expo.modules.fitconnectsteptracker.StepTrackingService',
          'android:exported': 'false',
          'android:foregroundServiceType': 'health'
        }
      });
    }

    // Register BootReceiver
    const hasReceiver = application.receiver.some((r) => r.$['android:name'] === '.BootReceiver');
    if (!hasReceiver) {
      application.receiver.push({
        $: {
          'android:name': 'expo.modules.fitconnectsteptracker.BootReceiver',
          'android:exported': 'true'
        },
        'intent-filter': [{
          action: [{ $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } }]
        }]
      });
    }

    return config;
  });
};

module.exports = createRunOncePlugin(
  withStepTrackerPermissions,
  'fitconnect-step-tracker',
  '1.0.0'
);
