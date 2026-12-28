import {
  AuthorizationStatus,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';

import { api } from './api';
import { runNotificationAction } from './nav';
import { notifyLocal } from './notifications';

let started = false;

// Both a background-tapped and a cold-start (killed app, then tapped)
// notification arrive here, each carrying the same action/seriesId data
// fields the backend's admin-send-notification.js sets - see
// notifications.ts's initNotificationTapHandling for the foreground-tap
// equivalent.
function openFromNotification(remoteMessage: RemoteMessage) {
  runNotificationAction(remoteMessage.data);
}

/**
 * Registers this device for Firebase push (e.g. the "coins added" message
 * the backend sends once an admin approves a coin request, even if the app
 * is fully closed) - a no-op if Firebase isn't configured in this build
 * (no google-services.json, e.g. local dev without the CI secret).
 */
export async function registerPush() {
  if (started) return;
  started = true;
  try {
    const messaging = getMessaging();
    const authStatus = await requestPermission(messaging);
    const enabled = authStatus === AuthorizationStatus.AUTHORIZED || authStatus === AuthorizationStatus.PROVISIONAL;
    if (!enabled) return;

    const send = (token: string) => api('/api/register-push-token', { method: 'POST', body: JSON.stringify({ token }) }).catch(() => {});
    send(await getToken(messaging));
    onTokenRefresh(messaging, send);

    // A background/killed app shows the "notification" payload automatically -
    // in the foreground Firebase doesn't, so show the same thing locally.
    onMessage(messaging, async (remoteMessage: RemoteMessage) => {
      const { title, body, android } = remoteMessage.notification ?? {};
      if (title) await notifyLocal(title, body ?? '', remoteMessage.data, android?.imageUrl);
    });

    // Required once a background handler is registered at all, even as a
    // no-op - the OS still displays the "notification" payload on its own;
    // this just satisfies Firebase so it doesn't warn about a missing handler.
    setBackgroundMessageHandler(messaging, async () => {});
    // Tapped while backgrounded (app already running, brought to front).
    onNotificationOpenedApp(messaging, openFromNotification);
    // Tapped from fully killed - the app's first render needs this, not an event.
    getInitialNotification(messaging).then((remoteMessage) => {
      if (remoteMessage) openFromNotification(remoteMessage);
    });
  } catch {
    // Firebase native module missing/unconfigured in this build - push just won't work here.
  }
}
