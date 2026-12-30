import { config } from '@/config';
import { allRealSeries, episodeDisplayTitle, episodeImageUri, isAdvanceEpisode, isRealSeries, realEpisodes, realSeries, useAllSeries } from '@/lib/catalog';

export type Genre = 'Fantasy' | 'Drama' | 'Romance' | 'System' | 'Horror' | 'Thriller';

export type Series = {
  id: string;
  telugu: string;
  name: string;
  /** Null for a real series the admin never set a genre for - never a made-up value (see adaptPlaylist). */
  genre: Genre | string | null;
  plays: string;
  episodes: number;
  /** Main colour used on buttons and highlights for this series. */
  accent: string;
  /** Dark colour used behind the player. */
  deep: string;
  narrator: string;
  about: string;
  completed?: boolean;
  newDaily?: boolean;
  /** Price in coins for the whole series. Only set this on paid series that aren't unlocked yet - cleared once bought, so unlock UI stops asking for payment. */
  fullPrice?: number;
  /** Whether this series is a paid one at all, regardless of whether it's already unlocked - used to list it under "Premium series" even after purchase. */
  isPaid?: boolean;
  /** Real view count, for ranking "Most played" - sample series don't have one. */
  views?: number;
  /** Returns the audio link of an episode. Without it, the sample sound plays. */
  audio?: (episode: number) => string;
  /** Admin-set note shown with this series (see AdminDashboard's "Series note") - sample series don't have one. */
  note?: string;
  /** 'membership' mixes several series' episodes together by upload date - sample series are always 'normal'. */
  kind?: string;
};

/** SAMPLE SERIES. Replace with your own. Images are matched by `id` in images.ts. */
export const SERIES: Series[] = [
  { id: 'agni', telugu: 'అగ్ని వీరుడు', name: 'Agni Veerudu', genre: 'Fantasy', plays: '41.9M', episodes: 629, accent: '#ff8438', deep: '#2a0f0a', newDaily: true, narrator: 'Kiran Varma', about: 'A blacksmith’s son wakes up with a fire that will not burn him. The kingdom that killed his father wants it back.' },
  { id: 'rani', telugu: 'రాణి', name: 'Rani', genre: 'Drama', plays: '38.2M', episodes: 338, accent: '#ee6fb0', deep: '#290a23', newDaily: true, fullPrice: 250, narrator: 'Sindhu Rao', about: 'They married her for the company shares. She came for the chairman’s seat.' },
  { id: 'naga', telugu: 'నాగలోకం', name: 'Naga Lokam', genre: 'Fantasy', plays: '64.6M', episodes: 412, accent: '#4bd99a', deep: '#05231b', completed: true, narrator: 'Anand Murthy', about: 'Beneath the Krishna river sleeps a city that was never meant to be found. One lamp, one diver, seven hoods.' },
  { id: 'level', telugu: 'లెవెల్ జీరో', name: 'Level 0', genre: 'System', plays: '52.1M', episodes: 709, accent: '#7d97ff', deep: '#0d0e38', newDaily: true, fullPrice: 400, narrator: 'Rahul Teja', about: 'Everyone in Hyderabad got a power. Arjun got an error message. Then it started levelling up.' },
  { id: 'monsoon', telugu: 'మిడ్‌నైట్ మాన్‌సూన్', name: 'Midnight Monsoon', genre: 'Romance', plays: '18.4M', episodes: 212, accent: '#f6bd4f', deep: '#0d2226', completed: true, narrator: 'Sindhu Rao', about: 'One umbrella, one last bus, and a stranger who already knows her name.' },
  { id: 'mettu', telugu: 'పదమూడో మెట్టు', name: 'Padamoodo Mettu', genre: 'Horror', plays: '12.6M', episodes: 96, accent: '#86cfdf', deep: '#071c23', completed: true, narrator: 'Latha Devi', about: 'The old bungalow has twelve steps in daylight. Count again after midnight.' },
  { id: 'harbour', telugu: 'హార్బర్ కింగ్', name: 'Harbour King', genre: 'Thriller', plays: '29.7M', episodes: 254, accent: '#ff9f5c', deep: '#24170e', fullPrice: 200, narrator: 'Kiran Varma', about: 'He left the docks ten years ago with nothing. This morning every boat in Vizag is waiting for him.' },
  { id: 'kala', telugu: 'కాలచక్రం', name: 'Kala Chakram', genre: 'System', plays: '22.3M', episodes: 301, accent: '#d09bff', deep: '#200e36', newDaily: true, narrator: 'Anand Murthy', about: 'An archaeologist digs up a wheel that turns centuries. Somebody on the other side is turning it too.' },
  { id: 'sita', telugu: 'సీతాకోక', name: 'Seethakoka', genre: 'Romance', plays: '16.8M', episodes: 148, accent: '#3fd0be', deep: '#0a2623', completed: true, narrator: 'Latha Devi', about: 'Every harvest the butterflies return to her field. This year, so does he.' },
];

export const GENRES = ['All', 'Fantasy', 'Drama', 'Romance', 'System', 'Horror', 'Thriller'] as const;
/** Big pictures at the top of Home, in order. */
export const FEATURED = ['agni', 'naga', 'rani', 'level', 'sita'];
const TOP = ['naga', 'level', 'agni', 'rani', 'harbour', 'kala', 'monsoon', 'sita', 'mettu'];

// A real series (a UUID id) is looked up from the live catalog first; a
// sample id like "agni" is never a real id, so this never shadows the
// sample lookup below it - see lib/catalog.ts.
export const getSeries = (id: string) => realSeries(id) ?? SERIES.find((s) => s.id === id) ?? SERIES[0];

/** getSeries for screens: draws them again when the series arrive or change. */
export function useGetSeries() {
  const all = useAllSeries();
  return (id: string) => all.find((s) => s.id === id) ?? SERIES.find((s) => s.id === id) ?? SERIES[0];
}
export const useSeries = (id: string) => useGetSeries()(id);

export const isSampleSeries = (id: string) => SERIES.some((s) => s.id === id);

/** Real series loaded from the backend. Sample series are excluded from every list/search/home grid - getSeries() still falls back to them for direct lookups (Hero, onboarding) that reference a fixed sample id. */
export const getAllSeries = () => allRealSeries();

export type ListKey = 'arrivals' | 'top' | 'new' | 'advance' | 'paid' | 'done' | 'all';
const addedDates = new WeakMap<object, string>();
/**
 * When a series was added: the upload date of its oldest loaded episode. '' until its episodes have loaded.
 * Remembered per episode list, because getLists runs again and again while the series load.
 */
function addedOn(s: Series) {
  const episodes = realEpisodes(s.id);
  if (!episodes) return '';
  let oldest = addedDates.get(episodes);
  if (oldest === undefined) {
    oldest = episodes.reduce((min, e) => (e.created_at && (!min || e.created_at < min) ? e.created_at : min), '');
    addedDates.set(episodes, oldest);
  }
  return oldest;
}
const byViews = (a: Series, b: Series) => (b.views ?? 0) - (a.views ?? 0);
function newArrivals(all: Series[]) {
  return all
    .filter((s) => s.kind !== 'membership')
    .map((s) => ({ s, added: addedOn(s) }))
    .filter((x) => x.added)
    .sort((a, b) => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0))
    .slice(0, 20)
    .map((x) => x.s);
}

/** The rows of Home and their "See all" pages. Screens pass in useAllSeries(). */
export function getLists(all: Series[]): Record<ListKey, { title: string; items: Series[] }> {
  return {
    arrivals: { title: 'New arrivals', items: newArrivals(all) },
    top: { title: 'Most played this week', items: [...all].sort(byViews).slice(0, 9) },
    new: { title: 'New episodes daily', items: all.filter((s) => s.newDaily) },
    advance: { title: 'Advance episodes', items: all.filter((s) => s.kind !== 'membership' && hasAdvanceEpisodes(s)) },
    paid: { title: 'Premium series', items: all.filter((s) => s.isPaid || s.fullPrice) },
    done: { title: 'Top completed stories', items: all.filter((s) => s.completed).sort(byViews) },
    all: { title: 'All series', items: all },
  };
}
/** Sample-only - kept for anything not yet updated to read getLists(). */
export const LISTS: Record<ListKey, { title: string; items: Series[] }> = {
  arrivals: { title: 'New arrivals', items: SERIES },
  top: { title: 'Most played this week', items: TOP.map((id) => SERIES.find((s) => s.id === id) ?? SERIES[0]) },
  new: { title: 'New episodes daily', items: SERIES.filter((s) => s.newDaily) },
  advance: { title: 'Advance episodes', items: SERIES.filter((s) => !s.completed) },
  paid: { title: 'Premium series', items: SERIES.filter((s) => s.fullPrice) },
  done: { title: 'Top completed stories', items: SERIES.filter((s) => s.completed) },
  all: { title: 'All series', items: SERIES },
};

/* Sample episode names and lengths, until real ones are connected. */
const TITLES = ['The First Sign', 'A Door Left Open', 'Nobody Told Her', 'The Night Train', 'Gun Shot', 'Blood and Salt', 'The Old Promise', 'Eyes in the Crowd', 'One Wrong Call', 'The Letter', 'Two Shadows', 'Before Sunrise', 'What Father Hid', 'The Bargain', 'Old Van, New Car', 'Broken Glass', 'A Name Returns', 'The Silent Room', 'Run', 'The Guest', 'Unpaid Debts', 'Half the Truth', 'The Other Brother', 'Storm Warning', 'No Way Back'];
export const episodeTitle = (s: Series, n: number) => {
  const real = realEpisodes(s.id)?.[n - 1];
  if (real) return episodeDisplayTitle(real);
  return TITLES[(n - 1 + SERIES.indexOf(s) * 4) % TITLES.length];
};
export const episodeSeconds = (s: Series, n: number) => {
  const real = realEpisodes(s.id)?.[n - 1];
  if (real) return real.duration_seconds || 1;
  return 540 + ((n * 137 + SERIES.indexOf(s) * 71) % 380);
};
/** Which series a membership episode actually belongs to (null for a normal series). */
export const episodeSeriesTitle = (s: Series, n: number) => (s.kind === 'membership' ? realEpisodes(s.id)?.[n - 1]?.seriesTitle || null : null);
/**
 * A membership mixes several series together - every episode should show its
 * own source series' cover, not the membership playlist's own (which would
 * otherwise be the same picture for every row, mini player and full player).
 * Undefined for a normal series, or before that episode's own image loads -
 * callers should fall back to getCover(s.id)/getArt(s.id) in that case.
 */
export const episodeCoverOverride = (s: Series, n: number) =>
  s.kind === 'membership' ? episodeImageUri(realEpisodes(s.id)?.[n - 1]) : undefined;
/** "3 Jan" - shown instead of a meaningless cross-series episode number for a membership. */
export const episodeDate = (s: Series, n: number) => {
  const iso = realEpisodes(s.id)?.[n - 1]?.created_at;
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
};

/* Advance episodes: made already, but released one per day. Completed series have none. */
// For a real, locked series the loaded episode list is only the free-preview
// slice, not the true count - s.episodes already carries the real total
// (from the backend's `series.total`), so use that instead of the array length.
export const lastEpisode = (s: Series) => (isRealSeries(s.id) ? s.episodes : s.episodes + (s.completed ? 0 : config.advanceEpisodes));
export const isAdvance = (s: Series, n: number) => {
  const real = realEpisodes(s.id)?.[n - 1];
  if (real) return isAdvanceEpisode(real);
  return n > s.episodes;
};
// A real series' total already includes its advance episodes, so `lastEpisode(s)
// > s.episodes` (the sample-data check) can never be true for one - whether it
// has any advance episodes has to come from the loaded episodes' own flag instead.
export const hasAdvanceEpisodes = (s: Series) => (isRealSeries(s.id) ? !!realEpisodes(s.id)?.some(isAdvanceEpisode) : lastEpisode(s) > s.episodes);
/**
 * Episode numbers to show on the "Advance episodes" tab. Sample series append
 * them after the normal run (episodes s.episodes+1..lastEpisode(s)) - a real
 * series' total already includes them in its normal 1..s.episodes range, so
 * they have to be picked out by each episode's own `advanced` flag instead.
 */
export const advanceEpisodeNumbers = (s: Series): number[] => {
  if (isRealSeries(s.id)) {
    const eps = realEpisodes(s.id) ?? [];
    return eps.flatMap((e, i) => (isAdvanceEpisode(e) ? [i + 1] : []));
  }
  const last = lastEpisode(s);
  return Array.from({ length: Math.max(0, last - s.episodes) }, (_, i) => s.episodes + 1 + i);
};
/** Episode count excluding advance episodes (already counted within s.episodes) - used wherever "all N episodes" is shown as a purchase incentive, so the pitch doesn't include episodes that are still trickling out daily. */
export const normalEpisodeCount = (s: Series) => s.episodes - advanceEpisodeNumbers(s).length;

/**
 * The episode number as printed in the real file name (e.g. "EP 12 - Title.mp3" -> 12),
 * not just n's position in the loaded list - a series with numbering gaps or merged-range
 * files can have a file printed "EP 12" sitting at array position 11, so n alone isn't
 * reliable for display. Falls back to n for sample series or a file name with no number.
 */
export const episodeFileNumber = (s: Series, n: number): number => {
  const real = realEpisodes(s.id)?.[n - 1];
  const match = real?.file_name?.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : n;
};
export function releaseDay(s: Series, n: number) {
  const day = new Date();
  day.setDate(day.getDate() + n - s.episodes);
  return day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export const episodePrice = (s: Series, n: number) => {
  const real = realEpisodes(s.id)?.[n - 1];
  if (real) return real.price_coins ?? config.episodePrice;
  return isAdvance(s, n) ? config.advancePrice : config.episodePrice;
};

/** Cost of buying every locked episode one by one. */
export const oneByOnePrice = (s: Series) => {
  const real = realEpisodes(s.id);
  if (real) return real.filter((e) => e.locked).reduce((sum, e) => sum + (e.price_coins ?? config.episodePrice), 0);
  return (s.episodes - config.freeEpisodes) * config.episodePrice;
};
