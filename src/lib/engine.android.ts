import { isRunningInExpoGo } from 'expo';
import { createVideoPlayer, type VideoPlayer } from 'expo-video';

import type { Engine, EngineEvents } from './engine.types';

/*
 * Android sound player. expo-video also plays audio files. It is used here because
 * expo-audio limits Android to 2x speed, and this app offers 3x and 4x.
 */

/** Expo Go has no background service, so the notification player only works in the installed app. */
const inBackground = !isRunningInExpoGo();

let player: VideoPlayer | null = null;
let events: EngineEvents | null = null;

function get() {
  if (player) return player;
  const p = createVideoPlayer(null);
  p.timeUpdateEventInterval = 0.25;
  p.preservesPitch = true;
  p.audioMixingMode = 'doNotMix';
  if (inBackground) {
    p.staysActiveInBackground = true;
    p.showNowPlayingNotification = true;
  }
  p.addListener('sourceLoad', ({ duration }) => events?.onReady(duration));
  p.addListener('timeUpdate', ({ currentTime }) => events?.onTime(currentTime, p.duration));
  p.addListener('playToEnd', () => events?.onEnd());
  p.addListener('playingChange', ({ isPlaying }) => {
    // Loading also stops the sound for a moment, so look again shortly after.
    setTimeout(() => {
      if (p.status === 'readyToPlay' && p.playing === isPlaying) events?.onPlayingChange(isPlaying);
    }, 400);
  });
  player = p;
  return p;
}

export const engine: Engine = {
  listen: (e) => {
    events = e;
  },
  load: ({ source, title, artist, artwork }) => {
    const metadata = { title, artist, artwork };
    get().replace(typeof source === 'number' ? { assetId: source, metadata } : { uri: source, metadata });
  },
  play: () => get().play(),
  pause: () => get().pause(),
  seek: (seconds) => {
    get().currentTime = seconds;
  },
  setSpeed: (speed) => {
    get().playbackRate = speed;
  },
};
