import * as Linking from 'expo-linking';
import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';

import { api, clearInitData, setInitData } from './api';
import { toast } from './store';

/*
 * Email/phone+password is not a real sign-up path yet: the backend (shared
 * with the Telegram Mini App) keys every account on a real Telegram id, so
 * only Telegram login can create a brand-new account. Email is meant to
 * become "sign in with an account you already linked from Profile" later,
 * the same way Google already works below - not wired here yet.
 */
export type LoginResult = { ok: true } | { ok: false; message: string };

const notReady: LoginResult = { ok: false, message: 'Login is not connected yet. Use Skip sign in.' };

export const logIn = async (emailOrPhone: string, password: string): Promise<LoginResult> => notReady;

// Same Google Cloud project/web client id as TeleMiniApp/src/api.js's
// GOOGLE_CLIENT_ID - the backend's google-login.js verifies the token's
// audience against that same id, so an idToken minted here (via this app's
// own Android OAuth client in the same project) is accepted there too.
const GOOGLE_WEB_CLIENT_ID = '264939828567-g59lpqioprs6010878dvrsnj52l4r1ud.apps.googleusercontent.com';

let googleConfigured = false;
function ensureGoogleConfigured() {
  if (googleConfigured) return;
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  googleConfigured = true;
}

/**
 * Resolves to whichever Telegram account already linked that Google account
 * from the web Mini App's Profile > Linked accounts (see google-login.js) -
 * same restriction as there: this never creates a brand-new account.
 */
export async function logInWithGoogle(): Promise<LoginResult> {
  ensureGoogleConfigured();
  try {
    await GoogleSignin.hasPlayServices();
    const result = await GoogleSignin.signIn();
    const idToken = result.data?.idToken;
    if (!idToken) return { ok: false, message: 'Google did not return a sign-in token. Try again.' };

    const { initData } = await api('/api/google-login', { method: 'POST', body: JSON.stringify({ credential: idToken }) });
    await setInitData(initData);
    return { ok: true };
  } catch (err) {
    if (isErrorWithCode(err) && (err.code === statusCodes.SIGN_IN_CANCELLED || err.code === statusCodes.IN_PROGRESS)) {
      return { ok: false, message: '' };
    }
    return { ok: false, message: err instanceof Error ? err.message : 'Google sign-in failed. Try again.' };
  }
}

type StartResponse = { token: string; deepLink: string; expiresIn: number };
type StatusResponse = { status: 'pending' | 'verified' | 'expired'; initData?: string };

const POLL_MS = 2000;

/**
 * There's no Telegram Login Widget here (that's a browser-only JS widget -
 * see TeleMiniApp's web version) and no existing initData to bootstrap from,
 * so this goes the other way round: ask the backend for a one-time t.me deep
 * link (rn-login-start.js), send the person into their own Telegram app to
 * tap Start on it, then poll (rn-login-status.js) until telegram-webhook.js
 * has marked that token verified with their real Telegram identity.
 */
export async function logInWithTelegram(): Promise<LoginResult> {
  let start: StartResponse;
  try {
    start = await api('/api/rn-login-start', { method: 'POST' });
  } catch {
    return { ok: false, message: 'Could not reach the server. Check your connection.' };
  }

  const opened = await Linking.openURL(start.deepLink).then(
    () => true,
    () => false,
  );
  if (!opened) return { ok: false, message: 'Could not open Telegram. Is it installed?' };

  toast('Tap Start in Telegram, then come back here.');

  const deadline = Date.now() + start.expiresIn * 1000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));

    let status: StatusResponse;
    try {
      status = await api('/api/rn-login-status', { method: 'POST', body: JSON.stringify({ token: start.token }) });
    } catch {
      continue; // one bad poll shouldn't end the whole attempt
    }

    if (status.status === 'verified' && status.initData) {
      await setInitData(status.initData);
      return { ok: true };
    }
    if (status.status === 'expired') return { ok: false, message: 'Login link expired. Try again.' };
  }
  return { ok: false, message: 'Login timed out. Try again.' };
}

export async function logOut() {
  await clearInitData();
}

/* ---------- checks before sending ---------- */
export function checkEmailOrPhone(value: string) {
  const text = value.trim();
  if (!text) return 'Enter your email or phone number';
  const digits = text.replace(/[\s-]/g, '');
  if (/^\+?\d+$/.test(digits)) return /^(\+?91)?[6-9]\d{9}$/.test(digits) ? '' : 'Enter a 10 digit mobile number';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text) ? '' : 'This email does not look right';
}
export const checkPassword = (value: string) => (value ? '' : 'Enter your password');
