import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { config } from '@/config';
import { episodePrice, getSeries } from '@/data/series';

import { api } from './api';
import { isRealSeries, loadEpisodes, markBought, realEpisodes, realSeriesGate } from './catalog';
import { clearDownloadsCache } from './downloads';

export type Progress = { id: string; n: number; p: number };
export type Activity = { title: string; date: string; coins: number; waiting?: boolean };
export type Unlock = { id: string; n: number; full: boolean };
type Flags = Record<string, true>;

const key = (id: string, n: number) => `${id}:${n}`;
export const splitKey = (k: string) => {
  const [id, n] = k.split(':');
  return { id, n: Number(n) };
};
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Saved on the phone. The starting values are SAMPLE DATA that match the design.
 * Before launch, coins, purchases and payment requests must move to your server:
 * anything kept only on the phone can be edited by the user.
 */
type Data = {
  coins: number;
  episodes: Flags;
  full: Flags;
  saved: string[];
  downloads: string[];
  progress: Progress[];
  waiting: number[];
  activity: Activity[];
  phone: boolean;
  google: boolean;
  /** The real linked phone/Google identity, once synced from the account (see syncCoins) - null for a guest, or before the first sync. */
  phoneNumber: string | null;
  googleEmail: string | null;
  /** The real Telegram name/username, once synced from the account (see syncCoins) - null for a guest, or before the first sync. Screens fall back to config.user's sample name/handle until then. */
  profileName: string | null;
  profileHandle: string | null;
  /** The signed-in user's real refer-and-earn link (see referral-info.js), once synced - null for a guest, or before the first sync. Screens fall back to config.referLink until then. */
  referralLink: string | null;
  /** null until the user logs in. Guest is the test button on the login screen. */
  session: null | 'guest' | 'account';
};

/** Coins a new user starts with. */
const START_COINS = 0;

const sample: Data = {
  coins: START_COINS,
  // Real purchases/favourites/downloads always come from something the user
  // actually did (buying, tapping the heart, downloading) - no fake pre-owned
  // demo entries here, or Library would show things a new user never touched.
  episodes: {},
  full: {},
  saved: [],
  downloads: [],
  progress: [],
  waiting: [],
  activity: [
    { title: 'Referral: Mini App Tp', date: '18 Dec 2026', coins: 5 },
    { title: 'Agni Veerudu, Ep 7', date: '17 Dec 2026', coins: -5 },
    { title: 'Level 0, Ep 8', date: '16 Dec 2026', coins: -5 },
    { title: 'Level 0, Ep 7', date: '16 Dec 2026', coins: -5 },
    { title: 'Agni Veerudu, Ep 6', date: '15 Dec 2026', coins: -5 },
    { title: 'Level 0, Ep 6', date: '15 Dec 2026', coins: -5 },
    { title: 'Bought 45 coins', date: '15 Dec 2026', coins: 45 },
    { title: 'Harbour King, full series', date: '8 Dec 2026', coins: -200 },
    { title: 'Bought 200 coins', date: '8 Dec 2026', coins: 200 },
  ],
  phone: false,
  google: false,
  phoneNumber: null,
  googleEmail: null,
  profileName: null,
  profileHandle: null,
  referralLink: null,
  session: null,
};

type Actions = {
  toggleSaved: (id: string) => boolean;
  toggleDownload: (id: string, n: number) => boolean;
  clearDownloads: () => void;
  setProgress: (id: string, n: number, p: number) => void;
  setSession: (session: Data['session']) => void;
  /** Takes the coins and unlocks. Returns false when there are not enough coins (or the real unlock call failed). */
  buy: (u: Unlock) => Promise<boolean>;
  requestCoins: (coins: number) => Promise<void>;
  approveCoins: () => { before: number; added: number };
  /** Replaces local coins/activity with the real account's, once logged in - see lib/catalog.ts's loadPlaylists for the series-list equivalent. */
  syncCoins: () => Promise<void>;
};

export const useData = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...sample,
      toggleSaved: (id) => {
        const on = !get().saved.includes(id);
        set((s) => ({ saved: on ? [...s.saved, id] : s.saved.filter((x) => x !== id) }));
        // Real series: persist to the account (see favourite-toggle.js) so it
        // follows across devices/reinstalls, not just this one's storage -
        // applied optimistically above already, reverted if the call fails.
        if (isRealSeries(id)) {
          api('/api/favourite-toggle', { method: 'POST', body: JSON.stringify({ playlistId: id }) }).catch(() => {
            set((s) => ({ saved: on ? s.saved.filter((x) => x !== id) : [...s.saved, id] }));
            toast('Could not update favourites. Check your connection.');
          });
        }
        return on;
      },
      toggleDownload: (id, n) => {
        const k = key(id, n);
        const on = !get().downloads.includes(k);
        set((s) => ({ downloads: on ? [...s.downloads, k] : s.downloads.filter((x) => x !== k) }));
        return on;
      },
      clearDownloads: () => {
        set({ downloads: [] });
        clearDownloadsCache(); // also wipes the real on-disk episode cache, not just this bookmark list
      },
      setProgress: (id, n, p) => set((s) => ({ progress: [{ id, n, p }, ...s.progress.filter((x) => x.id !== id)] })),
      setSession: (session) => set({ session }),
      buy: async (u) => {
        // Real series: the backend is the source of truth for coins and
        // locks (purchases/free-preview/advance pricing all live there), so
        // this calls the real unlock endpoint instead of touching local
        // flags - see unlock-episode.js/unlock-series.js.
        if (isRealSeries(u.id)) {
          try {
            const res = u.full
              ? await api('/api/unlock-series', { method: 'POST', body: JSON.stringify({ playlistId: u.id }) })
              : await api('/api/unlock-episode', { method: 'POST', body: JSON.stringify({ episodeId: realEpisodes(u.id)?.[u.n - 1]?.id }) });
            set({ coins: res.coins });
            if (u.full) markBought(u.id);
            await loadEpisodes(u.id, true); // refresh locked flags for this series
            return true;
          } catch {
            return false;
          }
        }
        const price = unlockPrice(u);
        if (!canUnlock(u) || get().coins < price) return false;
        const title = `${getSeries(u.id).name}, ${u.full ? 'full series' : `Ep ${u.n}`}`;
        set((s) => ({
          coins: s.coins - price,
          full: u.full ? { ...s.full, [u.id]: true } : s.full,
          episodes: u.full ? s.episodes : { ...s.episodes, [key(u.id, u.n)]: true },
          activity: [{ title, date: today(), coins: -price }, ...s.activity],
        }));
        return true;
      },
      requestCoins: async (coins) => {
        // The real claim (see coin-claim.js) is the one the admin actually
        // sees and approves in Telegram - it must go through before the
        // local "waiting" state is shown, or a rejected/failed request (wrong
        // amount, the 12am-6am IST pause, no network) would look identical to
        // a real pending one with nothing ever reaching the admin.
        await api('/api/coin-claim', { method: 'POST', body: JSON.stringify({ coins }) });
        set((s) => ({
          waiting: [...s.waiting, coins],
          activity: [{ title: `Buying ${coins} coins`, date: today(), coins, waiting: true }, ...s.activity],
        }));
      },
      approveCoins: () => {
        const before = get().coins;
        const added = waitingTotal(get().waiting);
        set((s) => ({
          coins: before + added,
          waiting: [],
          activity: s.activity.map((a) => (a.waiting ? { title: `Bought ${a.coins} coins`, date: a.date, coins: a.coins } : a)),
        }));
        return { before, added };
      },
      syncCoins: async () => {
        try {
          const whoami = await api('/api/whoami');
          const history = await api('/api/coin-history');
          const favourites = await api('/api/favourites').catch(() => ({ items: [] as string[] }));
          // 403 while refer-and-earn isn't gated open yet (see referral-info.js) - keep whatever was last loaded.
          const referral = await api('/api/referral-info').catch(() => null);
          set((s) => ({
            coins: whoami.coins ?? 0,
            waiting: whoami.pendingCoinClaim ? [whoami.pendingCoinClaim.coins] : [],
            activity: (history.items || []).map((it: { title: string; at: string; coins: number; pending?: boolean }) => ({
              title: it.title,
              date: new Date(it.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
              coins: it.coins,
              waiting: it.pending,
            })),
            phone: !!whoami.phoneLinked,
            phoneNumber: whoami.phoneLinked ?? null,
            google: !!whoami.googleLinked,
            googleEmail: whoami.googleLinked?.email ?? null,
            profileName: [whoami.firstName, whoami.lastName].filter(Boolean).join(' ') || s.profileName,
            profileHandle: whoami.username ? `@${whoami.username}` : s.profileHandle,
            referralLink: referral?.referralLink ?? s.referralLink,
            // Real favourites (see favourite-toggle.js) replace whatever this
            // device had for real series - any sample-series favourite stays,
            // since those never had a server copy to begin with.
            saved: [...new Set([...s.saved.filter((id) => !isRealSeries(id)), ...(favourites.items ?? [])])],
          }));
        } catch {
          // Offline or not logged in yet - keep whatever was last loaded/local.
        }
      },
    }),
    {
      name: 'tp-data-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 4,
      // Version 2 removed the 12000 test coins, also on phones that had them saved.
      // Version 3 removed the sample "Continue listening" entries, also on
      // phones that had them saved from before real episodes existed.
      // Version 4 removed the sample pre-owned/favourited/downloaded demo
      // entries (Harbour King "bought", Agni/Level episodes "unlocked", Naga
      // Lokam/Seethakoka "favourited"), also on phones that had them saved.
      migrate: (old, version) => {
        const data = old as Data;
        const v2 = version < 2 ? { ...data, coins: START_COINS, activity: data.activity.filter((a) => a.title !== 'Test coins') } : data;
        const v3 = version < 3 ? { ...v2, progress: [] } : v2;
        const v4 = version < 4 ? { ...v3, full: {}, episodes: {}, saved: [], downloads: [] } : v3;
        return v4 as Data & Actions;
      },
    },
  ),
);

/** True once the saved data has been read from the phone. */
export const useLoaded = () => useSyncExternalStore(useData.persist.onFinishHydration, useData.persist.hasHydrated, () => false);

export const waitingTotal = (w: number[]) => w.reduce((a, b) => a + b, 0);
export const unlockPrice = (u: Unlock) => (u.full ? getSeries(u.id).fullPrice ?? 0 : episodePrice(getSeries(u.id), u.n));

type Owned = Pick<Data, 'full' | 'episodes'>;
export const isOpen = (d: Owned, id: string, n: number) => {
  // Real series: the backend already decided locked/unlocked per episode
  // (free preview, purchases, paid-mode gating all considered) - trust it
  // instead of the local-only flags below, which only ever apply to the
  // bundled sample series.
  const real = realEpisodes(id)?.[n - 1];
  if (real) return !real.locked;
  return n <= config.freeEpisodes || !!d.full[id] || !!d.episodes[key(id, n)];
};
export const canUnlock = (u: Unlock) => {
  if (isRealSeries(u.id)) {
    if (u.full) return !!realSeriesGate(u.id)?.locked;
    return !!realEpisodes(u.id)?.[u.n - 1]?.locked;
  }
  const d = useData.getState();
  return u.full ? !d.full[u.id] : !isOpen(d, u.id, u.n);
};
export function firstLocked(d: Owned, id: string) {
  const last = getSeries(id).episodes;
  let n = 1;
  while (n < last && isOpen(d, id, n)) n++;
  return n;
}
/** How many episodes a paid series lists before its unlock card. */
export function previewCount(d: Owned, id: string) {
  const last = getSeries(id).episodes;
  let n = config.paidPreviewEpisodes;
  while (n < last && isOpen(d, id, n + 1)) n++;
  return Math.min(n, last);
}
export const downloadKey = key;

/* ---------- screen state, not saved ---------- */
export type LibraryTab = 'Purchased' | 'Favourites' | 'History';
export type SheetState =
  | { type: 'unlock'; want: Unlock }
  | { type: 'freeDone'; id: string }
  | { type: 'won'; want: Unlock; before: number }
  | { type: 'pay'; amount: number }
  | { type: 'review'; sent: boolean }
  | { type: 'approved'; before: number; added: number }
  | { type: 'sleep' }
  | { type: 'speed' }
  | { type: 'repeat' }
  | { type: 'episodes' }
  | { type: 'clear' }
  | { type: 'link'; what: 'phone' | 'google' }
  | { type: 'about'; id: string }
  | { type: 'update'; version: string; url: string };

type Ui = {
  sheet: SheetState | null;
  playerOpen: boolean;
  toast: { text: string; id: number } | null;
  splash: 'on' | 'out' | 'off';
  /** Screen before login. */
  welcome: 'start' | 'login';
  /** The login screen opened by itself because the saved login was missing or too old. */
  sessionEnded: boolean;
  featured: number;
  libraryTab: LibraryTab;
  pack: number;
  /** What the user was trying to unlock when they went to buy coins. */
  want: Unlock | null;
  /** Series whose list should animate in after a full unlock. */
  fresh: string | null;
};
export const useUi = create<Ui>(() => ({
  sheet: null, playerOpen: false, toast: null, splash: 'on', welcome: 'start', sessionEnded: false, featured: 0, libraryTab: 'Purchased', pack: 50, want: null, fresh: null,
}));

export const openSheet = (sheet: SheetState) => useUi.setState(sheet.type === 'unlock' ? { sheet, want: sheet.want } : { sheet });
export const closeSheet = () => useUi.setState({ sheet: null });
export const openPlayer = () => useUi.setState({ playerOpen: true });
export const closePlayer = () => useUi.setState({ playerOpen: false });
let toastId = 0;
export const toast = (text: string) => useUi.setState({ toast: { text, id: ++toastId } });
