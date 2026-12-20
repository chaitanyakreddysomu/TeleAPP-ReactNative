import * as FileSystem from 'expo-file-system/legacy';

import { realStreamUrl } from './catalog';

/**
 * Silent background episode cache, same idea as the web Mini App's
 * audioCache.js - no progress shown anywhere, just files quietly saved to
 * disk ahead of when they're needed. Unlike the web version (which has to
 * manually fetch a partial blob to work around <audio> buffering issues),
 * expo-video/expo-audio already stream and seek a network URL fine, so
 * nothing here blocks or changes playback - it only prefetches ahead.
 */
const DIR = `${FileSystem.cacheDirectory}tp-audio/`;
const inFlight = new Map<string, Promise<void>>();
/** Episode ids whose "download the next one" chain has already fired, so a repeat play doesn't restart it. */
const chained = new Set<string>();

function pathFor(episodeId: string) {
  return `${DIR}${episodeId}`;
}

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
}

/** Local file uri for an episode already fully cached, or null. */
export async function cachedUri(episodeId: string): Promise<string | null> {
  const info = await FileSystem.getInfoAsync(pathFor(episodeId));
  return info.exists ? info.uri : null;
}

function downloadEpisode(episodeId: string): Promise<void> {
  const existing = inFlight.get(episodeId);
  if (existing) return existing;
  const task = (async () => {
    const path = pathFor(episodeId);
    const info = await FileSystem.getInfoAsync(path);
    if (info.exists) return;
    await ensureDir();
    const tmp = `${path}.part`;
    const result = await FileSystem.downloadAsync(realStreamUrl(episodeId), tmp);
    if (result.status !== 200) {
      await FileSystem.deleteAsync(tmp, { idempotent: true });
      throw new Error(`Download failed: ${result.status}`);
    }
    await FileSystem.moveAsync({ from: tmp, to: path });
  })();
  inFlight.set(episodeId, task);
  task.catch(() => {}).finally(() => inFlight.delete(episodeId));
  return task;
}

/**
 * Called every time a real episode starts playing: makes sure it ends up
 * cached, then - once that's done - silently starts caching whatever plays
 * right after it. One episode ahead at a time, same as the web version's
 * single-ahead tier; each time playback reaches the next one, this runs
 * again and reaches one further, so a whole session ends up a episode ahead
 * of wherever the listener actually is.
 */
export function cacheAhead(episodeId: string, nextEpisodeId: string | undefined) {
  if (chained.has(episodeId)) return;
  chained.add(episodeId);
  downloadEpisode(episodeId)
    .then(() => {
      if (nextEpisodeId) downloadEpisode(nextEpisodeId).catch(() => {});
    })
    .catch(() => {});
}

export function clearDownloadsCache() {
  FileSystem.deleteAsync(DIR, { idempotent: true }).catch(() => {});
}
