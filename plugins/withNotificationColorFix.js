const { withAndroidManifest } = require('@expo/config-plugins');

// expo-notifications and @react-native-firebase/messaging both declare
// com.google.firebase.messaging.default_notification_color in AndroidManifest.xml -
// the manifest merger rejects the conflict unless one side explicitly wins.
module.exports = function withNotificationColorFix(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';

    const app = manifest.application[0];
    const metaData = app['meta-data'] || [];
    const entry = metaData.find(
      (m) => m.$['android:name'] === 'com.google.firebase.messaging.default_notification_color'
    );
    if (entry) {
      entry.$['tools:replace'] = 'android:resource';
    }
    return config;
  });
};
