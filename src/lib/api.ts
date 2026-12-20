import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Talks to the same backend as the Telegram Mini App version of this app
 * (TeleMiniApp/server-app) - same Supabase data, same streaming, same coins.
 * Every request carries whatever initData was minted at login (see
 * lib/auth.ts's logInWithTelegram) as the X-Telegram-Init-Data header, the
 * same way the Mini App's own src/api.js does it.
 */
export const API_BASE = 'https://telugupodcastapp.duckdns.org';
const INIT_DATA_KEY = 'tp-auth-initdata-v1';

let initData: string | null = null;
let loaded = false;

async function ensureLoaded() {
  if (loaded) return;
  initData = await AsyncStorage.getItem(INIT_DATA_KEY);
  loaded = true;
}

export async function setInitData(value: string) {
  initData = value;
  loaded = true;
  await AsyncStorage.setItem(INIT_DATA_KEY, value);
}

export async function clearInitData() {
  initData = null;
  loaded = true;
  await AsyncStorage.removeItem(INIT_DATA_KEY);
}

export async function isLoggedIn() {
  await ensureLoaded();
  return !!initData;
}

export async function api(path: string, options: RequestInit = {}) {
  await ensureLoaded();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
      ...(initData ? { 'X-Telegram-Init-Data': initData } : {}),
    },
  });
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json())?.error || '';
    } catch {
      // response wasn't JSON
    }
    const err = new Error(detail || `${path} failed: ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// <audio>/expo-audio can't send custom headers, so the stream endpoint takes
// initData as a query param instead - same convention as the Mini App's
// src/api.js streamUrl().
export function streamUrl(episodeId: string) {
  return `${API_BASE}/api/stream?episodeId=${encodeURIComponent(episodeId)}&auth=${encodeURIComponent(initData || '')}`;
}
