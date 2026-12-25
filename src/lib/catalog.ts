import { getColors } from 'react-native-image-colors';
import { create } from 'zustand';

import type { Genre, Series } from '@/data/series';

import { API_BASE, api, streamUrl as apiStreamUrl } from './api';
import { coverTheme, NOT_FOUND } from './coverColor';

/**
 * Real data from the shared backend (same one the Telegram Mini App version
 * of this app uses), layered on top of the sample `data/series.ts` content
 * instead of replacing it: a real series id (a UUID) never collides with a
 * sample id like "agni", so every sample-data code path in series.ts/store.ts
 * keeps working exactly as before, and a real-data branch runs alongside it
 * wherever this module has something cached for that id.
 */

export type RealEpisode = {
  id: string;
  title: string | null;
  performer: string | null;
  file_name: string;
  file_size: number;
  duration_seconds: number | null;
  created_at: string;
  is_paid?: boolean;
  price_coins?: number;
  locked: boolean;
  advanced?: boolean;
  beyondPreview?: boolean;
  /** Only set for a membership playlist's episodes - which series this one is actually from (see episodes.js). */
  seriesTitle?: string | null;
};

type SeriesGate = { locked: boolean; price: number; total: number; advanced: number; remaining: number; coins: number } | null;

const GENRES: Genre[] = ['Fantasy', 'Drama', 'Romance', 'System', 'Horror', 'Thriller'];
const PALETTE: { accent: string; deep: string }[] = [
  { accent: '#ff8438', deep: '#2a0f0a' },
  { accent: '#ee6fb0', deep: '#290a23' },
  { accent: '#4bd99a', deep: '#05231b' },
  { accent: '#7d97ff', deep: '#0d0e38' },
  { accent: '#f6bd4f', deep: '#0d2226' },
  { accent: '#86cfdf', deep: '#071c23' },
  { accent: '#ff9f5c', deep: '#24170e' },
  { accent: '#d09bff', deep: '#200e36' },
  { accent: '#3fd0be', deep: '#0a2623' },
];

function hash(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}
/** A real series has no hand-picked colour/genre - pick a stable one from its id instead of a random one every render. */
function paletteFor(id: string) {
  return PALETTE[hash(id) % PALETTE.length];
}
function safeGenre(g: string | null | undefined, id: string): Genre {
  return (GENRES as string[]).includes(g || '') ? (g as Genre) : GENRES[hash(id) % GENRES.length];
}

const coverThemes = new Map<string, { accent: string; deep: string }>();

/** Reads a series' colours from its own cover. Needs a native module, so it only runs in a real build, not in Expo Go. */
async function themeFromCover(url: string) {
  const known = coverThemes.get(url);
  if (known) return known;
  try {
    const theme = coverTheme(await getColors(url, { fallback: NOT_FOUND, cache: true, key: url, quality: 'low' }));
    if (theme) coverThemes.set(url, theme);
    return theme;
  } catch {
    return null;
  }
}

type ApiPlaylist = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  status: string;
  genre: string | null;
  active: boolean;
  isPaid: boolean;
  isPurchased?: boolean;
  priceCoins: number;
  episodeCount?: number;
  views?: number;
  note?: string | null;
  kind?: string;
};

/** "41.9M" style abbreviation, matching the sample series' own plays strings. */
function formatPlays(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const seriesById = new Map<string, Series>();
const imageUrlById = new Map<string, string>();
const episodesById = new Map<string, RealEpisode[]>();
const gateById = new Map<string, SeriesGate>();
const loadedEpisodeIds = new Set<string>();
const loadingEpisodes = new Map<string, Promise<void>>();

type CatalogState = {
  /** A new list with every change, so screens that use it are drawn again. */
  all: Series[];
  loadingPlaylists: boolean;
  /** True once every series was asked for its episodes. Before that, "no advance episodes" is not certain. */
  episodesChecked: boolean;
};
export const useCatalog = create<CatalogState>(() => ({ all: [], loadingPlaylists: false, episodesChecked: false }));
const bump = () => useCatalog.setState({ all: [...seriesById.values()] });
/**
 * All series from the server. Screens must use this (or useGetSeries in data/series.ts) instead of
 * allRealSeries(): the React Compiler keeps the first result of a plain function call, so a screen
 * drawn before the series arrived would stay empty.
 */
export const useAllSeries = () => useCatalog((c) => c.all);

function adaptPlaylist(p: ApiPlaylist): Series {
  const { accent, deep } = paletteFor(p.id);
  return {
    id: p.id,
    telugu: p.title,
    name: p.title,
    genre: safeGenre(p.genre, p.id),
    plays: formatPlays(p.views ?? 0),
    views: p.views ?? 0,
    episodes: p.episodeCount ?? 0,
    accent,
    deep,
    narrator: '',
    about: p.description || '',
    completed: p.status === 'completed',
    newDaily: p.status !== 'completed',
    fullPrice: p.isPaid && !p.isPurchased ? p.priceCoins : undefined,
    isPaid: p.isPaid,
    note: p.note || undefined,
    kind: p.kind === 'membership' ? 'membership' : 'normal',
  };
}

export type NoteConfig = { enabled: boolean; text: string };
export type PopupConfig = {
  enabled: boolean;
  title: string;
  message: string;
  buttonLabel: string;
  /** What tapping it does - missing on a popup saved before this existed, which falls back to 'series' if it has a seriesId. */
  action?: 'none' | 'series' | 'link';
  seriesId: string | null;
  link?: string;
  milestoneIndex: number | string | null;
  imageOnly: boolean;
  imageUrl: string;
};
type AppConfigState = {
  heroIds: string[];
  note: NoteConfig | null;
  popup: PopupConfig | null;
  popupSeenToday: boolean;
  milestone: { referrals: number; bonusCoins: number } | null;
  loaded: boolean;
};
export const useAppConfig = create<AppConfigState>(() => ({
  heroIds: [],
  note: null,
  popup: null,
  popupSeenToday: false,
  milestone: null,
  loaded: false,
}));

/** The admin's app-wide customisation (hero picks, note banner, top popup) - public, works for guests too. */
export async function loadAppConfig() {
  try {
    const res = await api('/api/app-config?platform=app');
    useAppConfig.setState({
      heroIds: res.heroIds || [],
      note: res.note || null,
      popup: res.popup || null,
      popupSeenToday: !!res.popupSeenToday,
      milestone: res.milestone || null,
      loaded: true,
    });
  } catch {
    useAppConfig.setState({ loaded: true });
  }
}

export async function loadPlaylists() {
  useCatalog.setState({ loadingPlaylists: true });
  try {
    const res = await api('/api/playlists');
    const items: ApiPlaylist[] = res.items || [];
    seriesById.clear();
    imageUrlById.clear();
    for (const p of items) {
      seriesById.set(p.id, adaptPlaylist(p));
      if (p.imageUrl) {
        const url = p.imageUrl.startsWith('http') ? p.imageUrl : `${API_BASE}${p.imageUrl}`;
        imageUrlById.set(p.id, url);
        void themeFromCover(url).then((theme) => {
          if (!theme) return;
          const s = seriesById.get(p.id);
          if (s) {
            seriesById.set(p.id, { ...s, ...theme });
            bump();
          }
        });
      }
    }
  } finally {
    useCatalog.setState({ loadingPlaylists: false });
    bump();
  }
  void loadAllEpisodes();
}

/** The advance mark lives on the episodes, so Home needs the episodes of every series. A few at a time, to go easy on the server. */
async function loadAllEpisodes() {
  const ids = [...seriesById.keys()];
  const worker = async () => {
    for (let id = ids.shift(); id; id = ids.shift()) {
      const next = id;
      await loadEpisodes(next).catch(() => loadEpisodes(next)).catch(() => {});
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  useCatalog.setState({ episodesChecked: true });
}

function episodeDisplayTitle(e: RealEpisode) {
  return e.title || e.file_name.replace(/\.[^.]+$/, '');
}

export function loadEpisodes(seriesId: string, force = false): Promise<void> {
  if (!force && loadedEpisodeIds.has(seriesId)) return Promise.resolve();
  // loadAllEpisodes and a series page can ask for the same series at the same
  // time - this makes the second one wait for the first instead of asking again.
  const existing = loadingEpisodes.get(seriesId);
  if (!force && existing) return existing;
  const task = (async () => {
    const res = await api(`/api/episodes?playlistId=${encodeURIComponent(seriesId)}`);
    const items: RealEpisode[] = res.items || [];
    episodesById.set(seriesId, items);
    gateById.set(seriesId, res.series ?? null);
    loadedEpisodeIds.add(seriesId);

    // The episode list knows the real episode count and lock/price state
    // exactly - more accurate than whatever playlists.js reported. While
    // locked, `items` is only the free-preview slice (see episodes.js) - the
    // true total lives on `series.total` instead, or every locked series would
    // show the preview count (e.g. 10) as its whole episode count.
    const s = seriesById.get(seriesId);
    if (s) {
      seriesById.set(seriesId, {
        ...s,
        episodes: res.series?.total ?? items.length,
        fullPrice: res.series?.locked ? res.series.price : s.fullPrice,
      });
    }
    bump();
  })();
  loadingEpisodes.set(seriesId, task);
  task.catch(() => {}).finally(() => loadingEpisodes.delete(seriesId));
  return task;
}

/** Right after buying a whole series: it has no price any more, so screens stop asking to unlock it. */
export function markBought(id: string) {
  const s = seriesById.get(id);
  if (s) seriesById.set(id, { ...s, fullPrice: undefined });
  bump();
}

export const isRealSeries = (id: string) => seriesById.has(id);
export const realSeries = (id: string) => seriesById.get(id);
export const allRealSeries = () => [...seriesById.values()];
export const realEpisodes = (id: string) => episodesById.get(id);
/** `advanced` is only sent while the episode is still locked for this user. `is_paid` also covers bought ones and the admin. */
export const isAdvanceEpisode = (e: RealEpisode) => !!(e.advanced || e.is_paid);
export const realSeriesGate = (id: string) => gateById.get(id) ?? null;
export const realImageUrl = (id: string) => imageUrlById.get(id);
export { episodeDisplayTitle };

/** Real streaming URL for a real episode id (see src/lib/api.ts's streamUrl). */
export const realStreamUrl = (episodeId: string) => apiStreamUrl(episodeId);

export function trackView(episodeId: string) {
  api('/api/track-view', { method: 'POST', body: JSON.stringify({ episodeId }) }).catch(() => {});
}
