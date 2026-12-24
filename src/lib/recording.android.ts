import { NativeModule, requireNativeModule } from 'expo';
import { create } from 'zustand';

/*
 * Whether the screen is being recorded right now (Android 15 and newer, see
 * modules/episode-player/.../RecordingGuard.kt). Older Android always says no.
 */

declare class Guard extends NativeModule<{ onScreenRecording: (e: { recording: boolean }) => void }> {
  isScreenRecording(): boolean;
}

const guard = requireNativeModule<Guard>('EpisodePlayer');

export const useRecording = create(() => ({ on: guard.isScreenRecording() }));
guard.addListener('onScreenRecording', (e) => useRecording.setState({ on: e.recording }));
