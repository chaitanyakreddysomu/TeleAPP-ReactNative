import * as Linking from 'expo-linking';

import { api, clearInitData, setInitData } from './api';
import { toast } from './store';

/*
 * Google and email/phone+password are not real sign-up paths yet: the
 * backend (shared with the Telegram Mini App) keys every account on a real
 * Telegram id, so only Telegram login can create a brand-new account.
 * Google/email are meant to become "sign in with an account you already
 * linked from Profile" later, the same way the Mini App's web version does
 * it - not wired here yet.
 */
export type LoginResult = { ok: true } | { ok: false; message: string };

const notReady: LoginResult = { ok: false, message: 'Login is not connected yet. Use Skip sign in.' };

export const logIn = async (emailOrPhone: string, password: string): Promise<LoginResult> => notReady;
export const logInWithGoogle = async (): Promise<LoginResult> => notReady;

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
