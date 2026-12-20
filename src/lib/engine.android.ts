import { NativeModule, requireNativeModule } from 'expo';
import { Image } from 'react-native';

import type { Engine, EngineEvents } from './engine.types';

/*
 * Android sound player. The player itself, its notification and its lock screen buttons
 * are our own small native module: modules/episode-player. It allows every speed
 * (expo-audio stops at 2x) and our own order of buttons (expo-video has fixed ones).
 * Native code needs a new build of the app. It does not run in Expo Go.
 */

type Tagged = { id: number };
type Events = {
  onReady: (e: Tagged & { duration: number }) => void;
  onTime: (e: Tagged & { time: number; duration: number }) => void;
  onEnd: (e: Tagged) => void;
  onPlaying: (e: Tagged & { playing: boolean }) => void;
  onSkipEpisode: (e: { by: 1 | -1 }) => void;
  onRepeatToggle: () => void;
  onFavoriteToggle: () => void;
};
declare class EpisodePlayer extends NativeModule<Events> {
  load(id: number, uri: string, title: string, artist: string, artwork: string | null): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  seek(seconds: number): Promise<void>;
  setSpeed(speed: number): Promise<void>;
  stop(): Promise<void>;
  setButtonState(repeatMode: number, favorite: boolean): Promise<void>;
}

const player = requireNativeModule<EpisodePlayer>('EpisodePlayer');

/** Number of the episode that is loaded now. Late events of the one before it are ignored. */
let current = 0;

export const engine: Engine = {
  listen: (events: EngineEvents) => {
    player.addListener('onReady', (e) => e.id === current && events.onReady(e.duration));
    player.addListener('onTime', (e) => e.id === current && events.onTime(e.time, e.duration));
    player.addListener('onEnd', (e) => e.id === current && events.onEnd());
    player.addListener('onPlaying', (e) => e.id === current && events.onPlayingChange(e.playing));
    player.addListener('onSkipEpisode', (e) => events.onSkipEpisode(e.by));
    player.addListener('onRepeatToggle', () => events.onRepeatToggle());
    player.addListener('onFavoriteToggle', () => events.onFavoriteToggle());
  },
  load: ({ source, title, artist, artwork }) => {
    current += 1;
    const uri = typeof source === 'number' ? (Image.resolveAssetSource(source)?.uri ?? '') : source;
    void player.load(current, uri, title, artist, artwork ?? null);
  },
  play: () => void player.play(),
  pause: () => void player.pause(),
  seek: (seconds) => void player.seek(seconds),
  setSpeed: (speed) => void player.setSpeed(speed),
  stop: () => void player.stop(),
  setButtonState: (repeatMode, favorite) => void player.setButtonState(repeatMode, favorite),
};
