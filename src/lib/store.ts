import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { config } from '@/config';
import { episodePrice, getSeries, isSampleSeries } from '@/data/series';

import { api } from './api';
import { isRealSeries, loadEpisodes, markBought, realEpisodes, realSeriesGate, useAllSeries } from './catalog';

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
  /**
   * The real in-flight coin purchase claim (see start-coin-claim.js) - exists
   * from the moment the pay sheet's QR is shown, well before "I have paid" is
   * tapped, so its ref id can be baked into the UPI note for the backend's
   * auto-match webhook (coin-auto-match.js) to match against a forwarded GPay
   * notification. null once resolved (approved/rejected) or before any
   * purchase is in progress.
   */
  claim: { claimId: string; refId: string; coins: number; submitted: boolean } | null;
};

/** Coins a new user starts with. */
const START_COINS = 0;

const sample: Data = {
  coins: START_COINS,
  // Real purchases/favourites always come from something the user actually
  // did (buying, tapping the heart) - no fake pre-owned
  // demo entries here, or Library would show things a new user never touched.
  episodes: {},
  full: {},
  saved: [],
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
  claim: null,
};

type Actions = {
  toggleSaved: (id: string) => boolean;
  setProgress: (id: string, n: number, p: number) => void;
  setSession: (session: Data['session']) => void;
  /** Takes the coins and unlocks. Returns false when there are not enough coins (or the real unlock call failed). */
  buy: (u: Unlock) => Promise<boolean>;
  /** Creates the real claim the moment the pay sheet's QR needs to show - see coin-claim-escalate.js for what happens if it's never submitted or auto-matched. */
  startCoinClaim: (coins: number) => Promise<void>;
  /** "I have paid" - flags the existing claim for manual admin review. Returns false if the claim was already resolved (e.g. auto-matched first). */
  submitCoinClaim: () => Promise<boolean>;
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
        set((s) => ({ saved: on ? [id, ...s.saved] : s.saved.filter((x) => x !== id) }));
        // Real series: persist to the account (see favourite-toggle.js) so it
        // follows across devices/reinstalls, not just this one's storage -
        // applied optimistically above already, reverted if the call fails.
        if (isRealSeries(id)) {
          api('/api/favourite-toggle', { method: 'POST', body: JSON.stringify({ playlistId: id }) }).catch(() => {
            set((s) => ({ saved: on ? s.saved.filter((x) => x !== id) : [id, ...s.saved.filter((x) => x !== id)] }));
            toast('Could not update favourites. Check your connection.');
          });
        }
        return on;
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
      startCoinClaim: async (coins) => {
        // Matches the web Mini App's flow exactly (see BuyCoins.jsx/
        // start-coin-claim.js): the claim and its ref id exist from the
        // moment the QR is shown, since a matching UPI notification can
        // auto-approve it before "I have paid" is ever tapped.
        const res = await api('/api/start-coin-claim', { method: 'POST', body: JSON.stringify({ coins }) });
        set({ claim: { claimId: res.claimId, refId: res.refId, coins: res.coins, submitted: false }, waiting: [res.coins] });
      },
      submitCoinClaim: async () => {
        const claim = get().claim;
        if (!claim) return false;
        const res = await api('/api/coin-claim', { method: 'POST', body: JSON.stringify({ claimId: claim.claimId }) });
        if (res.status !== 'pending') return false; // already resolved (e.g. auto-matched first) - nothing to submit
        set((s) => ({
          claim: s.claim ? { ...s.claim, submitted: true } : s.claim,
          activity: [{ title: `Buying ${claim.coins} coins`, date: today(), coins: claim.coins, waiting: true }, ...s.activity],
        }));
        return true;
      },
      approveCoins: () => {
        const before = get().coins;
        const added = waitingTotal(get().waiting);
        set((s) => ({
          coins: before + added,
          waiting: [],
          claim: null,
          activity: s.activity.map((a) => (a.waiting ? { title: `Bought ${a.coins} coins`, date: a.date, coins: a.coins } : a)),
        }));
        return { before, added };
      },
      syncCoins: async () => {
        try {
          const whoami = await api('/api/whoami');
          const history = await api('/api/coin-history');
          const favourites = await api('/api/favourites').catch(() => null);
          // 403 while refer-and-earn isn't gated open yet (see referral-info.js) - keep whatever was last loaded.
          const referral = await api('/api/referral-info').catch(() => null);
          set((s) => ({
            coins: whoami.coins ?? 0,
            waiting: whoami.pendingCoinClaim ? [whoami.pendingCoinClaim.coins] : [],
            // Keeps `claim` resumable across app restarts/foreground and
            // reflects auto-match/admin resolution (it goes back to null the
            // moment whoami stops returning a pending claim at all).
            claim: whoami.pendingCoinClaim
              ? {
                  claimId: whoami.pendingCoinClaim.id,
                  refId: whoami.pendingCoinClaim.ref_id,
                  coins: whoami.pendingCoinClaim.coins,
                  submitted: !!whoami.pendingCoinClaim.submitted,
                }
              : null,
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
            // since those never had a server copy to begin with. When the
            // request failed, the hearts on this phone stay as they are.
            saved: favourites ? [...new Set<string>([...(favourites.items ?? []), ...s.saved.filter(isSampleSeries)])] : s.saved,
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
        const v4 = version < 4 ? { ...v3, full: {}, episodes: {}, saved: [] } : v3;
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

/** The user's favourites, newest first. Leaves out series that are hidden, deleted or not loaded yet. */
export function useFavourites() {
  const all = useAllSeries();
  const saved = useData((d) => d.saved);
  return useMemo(() => saved.flatMap((id) => all.find((s) => s.id === id) ?? (isSampleSeries(id) ? getSeries(id) : [])), [all, saved]);
}

/* ---------- screen state, not saved ---------- */
export type LibraryTab = 'Purchased' | 'Favourites' | 'History';
export type SheetState =
  | { type: 'unlock'; want: Unlock }
  | { type: 'freeDone'; id: string }
  | { type: 'won'; want: Unlock; before: number }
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
  /**
   * Set right after handing off to the UPI app (see payWithUpi in
   * components/sheets/coins.tsx) - there's no QR popup anymore to leave the
   * pending-payment feedback on screen, so _layout.tsx's AppState listener
   * checks this when the app comes back to the foreground and pops the
   * "Waiting for review" sheet itself, then clears it.
   */
  awaitingUpiReturn: boolean;
};
export const useUi = create<Ui>(() => ({
  sheet: null, playerOpen: false, toast: null, splash: 'on', welcome: 'start', sessionEnded: false, featured: 0, libraryTab: 'Purchased', pack: 50, want: null, fresh: null,
  awaitingUpiReturn: false,
}));

export const openSheet = (sheet: SheetState) => useUi.setState(sheet.type === 'unlock' ? { sheet, want: sheet.want } : { sheet });
export const closeSheet = () => useUi.setState({ sheet: null });
export const openPlayer = () => useUi.setState({ playerOpen: true });
export const closePlayer = () => useUi.setState({ playerOpen: false });
let toastId = 0;
export const toast = (text: string) => useUi.setState({ toast: { text, id: ++toastId } });
