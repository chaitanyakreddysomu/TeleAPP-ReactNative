import { create } from 'zustand';

/** The web preview cannot tell when the screen is recorded. Android: recording.android.ts. */
export const useRecording = create(() => ({ on: false }));
