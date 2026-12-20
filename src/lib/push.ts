import { AuthorizationStatus, getMessaging, getToken, onMessage, onTokenRefresh, requestPermission, type RemoteMessage } from '@react-native-firebase/messaging';

import { api } from './api';
import { notifyLocal } from './notifications';

let started = false;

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
      const { title, body } = remoteMessage.notification ?? {};
      if (title) notifyLocal(title, body ?? '');
    });
  } catch {
    // Firebase native module missing/unconfigured in this build - push just won't work here.
  }
}
