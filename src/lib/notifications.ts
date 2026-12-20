import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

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

export function notifyLocal(title: string, body: string) {
  Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null }).catch(() => {});
}
