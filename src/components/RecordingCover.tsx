import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { pause, usePlayback } from '@/lib/player';
import { useRecording } from '@/lib/recording';
import { colors } from '@/theme';

import { Solid } from './Icon';
import { T } from './kit';

/**
 * Covers the whole app while the screen is being recorded, so the recording shows only this.
 * Screenshots are not affected.
 */
export function RecordingCover() {
  const on = useRecording((r) => r.on);
  useEffect(() => {
    if (on && usePlayback.getState().playing) pause();
  }, [on]);
  if (!on) return null;
  return (
    <View style={c.cover} accessibilityViewIsModal>
      <Solid name="lock" size={34} color={colors.mute} />
      <T w={700} s={20} style={c.mid}>Screen recording is not allowed</T>
      <T c={colors.mute} style={c.mid}>Stop the recording to keep listening.</T>
    </View>
  );
}

const c = StyleSheet.create({
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 1000, elevation: 1000, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32 },
  mid: { textAlign: 'center' },
});
