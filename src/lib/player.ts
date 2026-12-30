import { create } from 'zustand';

import { coverArtworkUri } from '@/data/images';
import { episodeSeconds, episodeTitle, getSeries, isAdvance, lastEpisode } from '@/data/series';

import { isRealSeries, loadEpisodes, realEpisodes, realStreamUrl, trackView } from './catalog';
import { cacheAhead, cachedUri } from './downloads';
import { engine } from './engine';
import { initNotifications } from './notifications';
import { isOpen, openPlayer, openSheet, toast, useData } from './store';
import { vibrateFail } from './vibrate';

/** Plays for every episode until you add real audio links in data/series.ts. */
const SAMPLE = require('@/assets/audio/sample.mp3') as number;

export type Repeat = 'off' | 'track' | 'list';

type Playback = {
  now: { id: string; n: number } | null;
  playing: boolean;
  time: number;
  duration: number;
  speed: number;
  sleepMinutes: number;
  repeat: Repeat;
  /** 1 when the last change went forward, -1 when it went back. Used by the player animation. */
  direction: 1 | -1;
};
export const usePlayback = create<Playback>(() => ({ now: null, playing: false, time: 0, duration: 1, speed: 1, sleepMinutes: 0, repeat: 'off', direction: 1 }));

/** Where to jump once the file has loaded, from 0 to 1. */
let startAt: number | null = null;
let sleepAt = 0;
let lastSave = 0;
let lastTap = 0;

function saveProgress() {
  const { now, time, duration } = usePlayback.getState();
  if (now) useData.getState().setProgress(now.id, now.n, Math.min(1, time / duration));
  lastSave = Date.now();
}

engine.listen({
  onReady: (found) => {
    const state = usePlayback.getState();
    if (!state.now) return;
    // Some files do not tell their length. Then the one from the episode list is used.
    const duration = found > 0 ? found : state.duration;
    const time = (startAt ?? 0) * duration;
    startAt = null;
    if (time > 0.5) engine.seek(time);
    usePlayback.setState({ time, duration });
  },
  onTime: (time, duration) => {
    const state = usePlayback.getState();
    // Right after a tap the player can still report the old position.
    if (!state.now || startAt !== null || Date.now() - lastTap < 300) return;
    usePlayback.setState(duration > 0 ? { time, duration } : { time });
    if (sleepAt && Date.now() > sleepAt) {
      setSleep(0);
      pause();
    }
    if (state.playing && Date.now() - lastSave > 4000) saveProgress();
  },
  onEnd: () => {
    const { now, playing, repeat } = usePlayback.getState();
    if (!now || !playing) return;
    if (repeat === 'track') return play(now.id, now.n, 0);
    // Repeat list: after the last unlocked episode, start again from episode 1.
    if (repeat === 'list' && !canPlay(now.id, now.n + 1)) return play(now.id, 1, 0);
    skipEpisode(1);
  },
  onPlayingChange: (playing) => {
    const state = usePlayback.getState();
    if (state.now && state.playing !== playing && Date.now() - lastTap > 1500) usePlayback.setState({ playing });
  },
  onSkipEpisode: (by) => skipEpisode(by),
  onRepeatToggle: () => cycleRepeat(),
  onFavoriteToggle: () => {
    const { now } = usePlayback.getState();
    if (now) useData.getState().toggleSaved(now.id);
  },
});

const REPEAT_CODE: Record<Repeat, 0 | 1 | 2> = { off: 0, track: 1, list: 2 };
/** Keeps the notification/lock screen's repeat and favorite icons matching the real state. */
function syncButtonState() {
  const { now, repeat } = usePlayback.getState();
  if (!now) return;
  engine.setButtonState(REPEAT_CODE[repeat], useData.getState().saved.includes(now.id));
}
usePlayback.subscribe((state, prev) => {
  if (state.repeat !== prev.repeat || state.now?.id !== prev.now?.id) syncButtonState();
});
useData.subscribe((state, prev) => {
  if (state.saved !== prev.saved) syncButtonState();
});

export function play(id: string, n: number, from?: number) {
  const s = getSeries(id);
  const saved = useData.getState().progress.find((x) => x.id === id && x.n === n);
  const at = from ?? (saved && saved.p < 0.99 ? saved.p : 0);
  const duration = episodeSeconds(s, n);
  const { now } = usePlayback.getState();
  const direction = now?.id === id && n < now.n ? -1 : 1;
  startAt = at;
  lastTap = Date.now();
  usePlayback.setState({ now: { id, n }, direction, playing: true, time: at * duration, duration });
  saveProgress();
  // Android 13+ hides the playback notification (though not the lock screen widget) without this -
  // asked here too, not just after login, since a sample episode can play before that.
  void initNotifications();
  engine.setSpeed(usePlayback.getState().speed);

  const realEpisode = isRealSeries(id) ? realEpisodes(id)?.[n - 1] : undefined;
  const meta = { title: episodeTitle(s, n), artist: s.narrator ? `${s.name} · ${s.narrator}` : s.name, artwork: coverArtworkUri(id) };

  if (!realEpisode) {
    engine.load({ source: s.audio?.(n) ?? SAMPLE, ...meta });
    engine.play();
    return;
  }
  trackView(realEpisode.id);
  cacheAhead(realEpisode.id, realEpisodes(id)?.[n]?.id);
  // A fully-downloaded episode plays from its local copy instead of always
  // streaming - this is also what makes resuming after a pause instant
  // instead of re-buffering from the network every time.
  cachedUri(realEpisode.id).then((local) => {
    const latest = usePlayback.getState().now;
    if (latest?.id !== id || latest.n !== n) return; // moved on before this resolved
    engine.load({ source: local ?? realStreamUrl(realEpisode.id), ...meta });
    engine.play();
  });
}

export function pause() {
  lastTap = Date.now();
  engine.pause();
  usePlayback.setState({ playing: false });
  saveProgress();
}
export function togglePlay() {
  if (usePlayback.getState().playing) return pause();
  lastTap = Date.now();
  engine.play();
  usePlayback.setState({ playing: true });
}
export function seekTo(seconds: number) {
  const { duration } = usePlayback.getState();
  const to = Math.max(0, Math.min(duration - 0.4, seconds));
  lastTap = Date.now();
  usePlayback.setState({ time: to });
  engine.seek(to);
}
export const skipSeconds = (by: number) => seekTo(usePlayback.getState().time + by);

const canPlay = (id: string, n: number) => n <= lastEpisode(getSeries(id)) && isOpen(useData.getState(), id, n);

export function skipEpisode(by: 1 | -1) {
  const { now, time } = usePlayback.getState();
  if (!now) return;
  if (by < 0 && (time > 5 || now.n === 1)) return seekTo(0);
  const n = now.n + by;
  if (n > lastEpisode(getSeries(now.id))) return pause();
  if (isOpen(useData.getState(), now.id, n)) return play(now.id, n, 0);
  pause();
  vibrateFail();
  const s = getSeries(now.id);
  // Ran out of the series' free preview while auto-advancing (not an advance
  // episode, which is individually buyable on its own) - show the same "take
  // premium" upsell card the episode list already uses. An advance episode
  // still gets the normal pick-one-or-buy-all sheet, same as tapping it
  // directly from the episode list would, so a not-yet-owned series doesn't
  // lose the per-episode option just because you reached it via auto-advance.
  if (s.fullPrice && !isAdvance(s, n)) return openSheet({ type: 'freeDone', id: now.id });
  openSheet({ type: 'unlock', want: { id: now.id, n, full: false } });
}

export function setSpeed(speed: number) {
  engine.setSpeed(speed);
  usePlayback.setState({ speed });
}
/** Stops and hides the mini player. */
export function closeMini() {
  pause();
  setSleep(0);
  engine.stop();
  usePlayback.setState({ now: null, time: 0 });
}
export const setRepeat = (repeat: Repeat) => usePlayback.setState({ repeat });
/** Cycles off -> track -> list -> off, for the notification/lock screen's single repeat button. */
const REPEAT_ORDER: Repeat[] = ['off', 'track', 'list'];
export function cycleRepeat() {
  const current = usePlayback.getState().repeat;
  setRepeat(REPEAT_ORDER[(REPEAT_ORDER.indexOf(current) + 1) % REPEAT_ORDER.length]);
}
export function setSleep(minutes: number) {
  sleepAt = minutes ? Date.now() + minutes * 60_000 : 0;
  usePlayback.setState({ sleepMinutes: minutes });
}

/** Opens an episode: plays it, or asks to unlock it. */
export function openEpisode(id: string, n: number) {
  const { now } = usePlayback.getState();
  if (now?.id === id && now.n === n) return openPlayer();
  // Tapped before the episodes of this series arrived: get them first, then try again.
  if (isRealSeries(id) && !realEpisodes(id)) {
    loadEpisodes(id).then(
      () => openEpisode(id, n),
      () => toast('Could not load this episode. Check your connection.'),
    );
    return;
  }
  if (!isOpen(useData.getState(), id, n)) return openSheet({ type: 'unlock', want: { id, n, full: false } });
  play(id, n);
  openPlayer();
}
export function resumeSeries(id: string) {
  openEpisode(id, useData.getState().progress.find((x) => x.id === id)?.n ?? 1);
}

export const clock = (t: number) => {
  const s = Math.max(0, Math.round(t));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
