// import { getColors } from 'react-native-image-colors'; // needs a dev-client rebuild (native module) - re-enable extractAccent() below once that's done
import { create } from 'zustand';

import type { Genre, Series } from '@/data/series';

import { API_BASE, api, streamUrl as apiStreamUrl } from './api';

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

// function darken(hex: string, factor: number) {
//   const n = parseInt(hex.replace('#', ''), 16);
//   const c = (shift: number) => Math.round(((n >> shift) & 255) * factor).toString(16).padStart(2, '0');
//   return `#${c(16)}${c(8)}${c(0)}`;
// }

// const extractedColors = new Map<string, { accent: string; deep: string }>();

/**
 * Pulls the real cover's dominant colour so a series' theme actually matches its
 * artwork, instead of the hash-picked placeholder. Commented out for now - it
 * needs react-native-image-colors (native module, already installed), which
 * means a dev-client rebuild before it'll run (won't work in plain Expo Go).
 * Re-enable by uncommenting this function, its getColors import above, and its
 * call site in loadPlaylists() below.
 */
// async function extractAccent(id: string, url: string) {
//   if (extractedColors.has(id)) return extractedColors.get(id)!;
//   try {
//     const result = await getColors(url, { fallback: paletteFor(id).accent, cache: true, key: id, quality: 'low' });
//     const accent =
//       result.platform === 'android'
//         ? result.dominant || result.vibrant || result.average
//         : result.platform === 'ios'
//           ? result.background || result.primary
//           : result.platform === 'web'
//             ? result.dominant
//             : undefined;
//     if (!accent) return null;
//     const palette = { accent, deep: darken(accent, 0.12) };
//     extractedColors.set(id, palette);
//     return palette;
//   } catch {
//     return null;
//   }
// }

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

type CatalogState = { version: number; loadingPlaylists: boolean };
export const useCatalog = create<CatalogState>(() => ({ version: 0, loadingPlaylists: false }));
const bump = () => useCatalog.setState((s) => ({ version: s.version + 1 }));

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
  };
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
        // Real-cover accent extraction - see extractAccent() above for why it's commented out.
        // void extractAccent(p.id, url).then((palette) => {
        //   if (!palette) return;
        //   const s = seriesById.get(p.id);
        //   if (s) {
        //     seriesById.set(p.id, { ...s, accent: palette.accent, deep: palette.deep });
        //     bump();
        //   }
        // });
      }
    }
  } finally {
    useCatalog.setState({ loadingPlaylists: false });
    bump();
  }
}

function episodeDisplayTitle(e: RealEpisode) {
  return e.title || e.file_name.replace(/\.[^.]+$/, '');
}

export function loadEpisodes(seriesId: string, force = false): Promise<void> {
  if (!force && loadedEpisodeIds.has(seriesId)) return Promise.resolve();
  // Home eagerly loads every series' episodes at once (to know which have
  // advance ones) - without this, a second call for the same series while
  // the first is still in flight would fire a duplicate request.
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

export const isRealSeries = (id: string) => seriesById.has(id);
export const realSeries = (id: string) => seriesById.get(id);
export const allRealSeries = () => [...seriesById.values()];
export const realEpisodes = (id: string) => episodesById.get(id);
export const realSeriesGate = (id: string) => gateById.get(id) ?? null;
export const realImageUrl = (id: string) => imageUrlById.get(id);
export { episodeDisplayTitle };

/** Real streaming URL for a real episode id (see src/lib/api.ts's streamUrl). */
export const realStreamUrl = (episodeId: string) => apiStreamUrl(episodeId);

export function trackView(episodeId: string) {
  api('/api/track-view', { method: 'POST', body: JSON.stringify({ episodeId }) }).catch(() => {});
}
