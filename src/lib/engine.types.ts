/** What the app needs from a sound player. */
export type Track = { source: string | number; title: string; artist: string; artwork?: string };

export type EngineEvents = {
  /** The file is loaded. Length in seconds. */
  onReady: (duration: number) => void;
  onTime: (time: number, duration: number) => void;
  onEnd: () => void;
  /** Sound started or stopped without the app asking: a call, another app, a notification button. */
  onPlayingChange: (playing: boolean) => void;
  /** Next (1) or previous (-1) was pressed in the notification, on headphones or in the car. */
  onSkipEpisode: (by: 1 | -1) => void;
  /** The repeat button was pressed in the notification/lock screen. */
  onRepeatToggle: () => void;
  /** The favorite (heart) button was pressed in the notification/lock screen. */
  onFavoriteToggle: () => void;
};

export type Engine = {
  listen: (events: EngineEvents) => void;
  load: (track: Track) => void;
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  setSpeed: (speed: number) => void;
  /** Stops the sound and removes the notification. */
  stop: () => void;
  /** So the notification/lock screen's repeat and favorite icons match the app's real state. */
  setButtonState: (repeatMode: 0 | 1 | 2, favorite: boolean) => void;
};
