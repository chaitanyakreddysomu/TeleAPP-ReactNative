import * as FileSystem from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { runNotificationAction } from './nav';

/*
 * Shows a system notification right now, from code already running in the
 * app - a purchase just completed, or (see lib/push.ts's onMessage) a
 * foreground Firebase push just arrived and needs the same on-screen
 * treatment a backgrounded/killed app gets automatically.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let permissionAsked = false;
export async function initNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Default', importance: AndroidImportance.DEFAULT });
  }
  if (permissionAsked) return;
  permissionAsked = true;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') await Notifications.requestPermissionsAsync();
}

export async function notifyLocal(title: string, body: string, data?: Record<string, unknown>, imageUrl?: string) {
  // expo-notifications only accepts a local file:// image, not a remote URL
  // (unlike the system tray's own rendering of a background/killed push,
  // which reads the remote imageUrl directly) - download it first so a
  // foreground push still shows the same picture.
  let image: string | undefined;
  if (imageUrl) {
    try {
      const dest = `${FileSystem.cacheDirectory}notif-${Date.now()}.jpg`;
      const { uri } = await FileSystem.downloadAsync(imageUrl, dest);
      image = uri;
    } catch {
      // image failed to download - still show the notification without it
    }
  }
  await Notifications.scheduleNotificationAsync({ content: { title, body, data, image }, trigger: null }).catch(() => {});
}

/**
 * Tapping a notification while the app is in the foreground goes through
 * expo-notifications (see notifyLocal above, used by push.ts's onMessage for
 * a foreground Firebase push) - a background/killed app's notification tap
 * goes through Firebase's own onNotificationOpenedApp/getInitialNotification
 * instead (see push.ts). Both run the same runNotificationAction on the same
 * data payload, so that's the one place that decides what a tap actually does.
 */
let tapHandlingStarted = false;
export function initNotificationTapHandling() {
  if (tapHandlingStarted) return;
  tapHandlingStarted = true;
  Notifications.addNotificationResponseReceivedListener((response) => {
    runNotificationAction(response.notification.request.content.data);
  });
}
