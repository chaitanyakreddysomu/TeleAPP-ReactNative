import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import type { Engine, EngineEvents } from './engine.types';

/* Sound player for the web preview on a computer. Android uses engine.android.ts. */

let player: AudioPlayer | null = null;
let events: EngineEvents | null = null;
let ready = false;

function get() {
  if (player) return player;
  const p = createAudioPlayer(null, { updateInterval: 250 });
  p.addListener('playbackStatusUpdate', (s) => {
    if (!s.isLoaded || !(s.duration > 0)) return;
    if (!ready) {
      ready = true;
      events?.onReady(s.duration);
      return;
    }
    if (s.didJustFinish) return events?.onEnd();
    events?.onTime(s.currentTime, s.duration);
    if (!s.isBuffering) events?.onPlayingChange(s.playing);
  });
  player = p;
  return p;
}

export const engine: Engine = {
  listen: (e) => {
    events = e;
  },
  load: ({ source }) => {
    ready = false;
    get().replace(source);
  },
  play: () => get().play(),
  pause: () => get().pause(),
  seek: (seconds) => void get().seekTo(seconds),
  setSpeed: (speed) => get().setPlaybackRate(speed),
  stop: () => get().pause(),
  setButtonState: () => {},
};
