import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useAppConfig } from '@/lib/catalog';
import { colors } from '@/theme';

import { T } from './kit';

/**
 * A thin banner at the very top of the app (see AdminDashboard's "App note
 * banner"). Renders nothing - takes up no space - when there's no note set.
 * Long text scrolls like a marquee instead of being cut off; short text sits
 * centered.
 */
export function NoteBar() {
  const note = useAppConfig((c) => c.note);
  const [textWidth, setTextWidth] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const x = useSharedValue(0);
  const scrolling = textWidth > 0 && trackWidth > 0 && textWidth > trackWidth;

  useEffect(() => {
    if (!scrolling) {
      x.set(0);
      return;
    }
    const distance = textWidth + 48;
    x.set(0);
    x.set(withRepeat(withTiming(-distance, { duration: distance * 18, easing: Easing.linear }), -1, false));
  }, [scrolling, textWidth, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  if (!note?.enabled || !note.text) return null;

  return (
    <View style={s.bar}>
      <View style={s.track} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
        {scrolling ? (
          <Animated.View style={[s.row, style]}>
            <T w={600} s={13} c="#fff" one onLayout={(e: any) => setTextWidth(e.nativeEvent.layout.width)}>{note.text}</T>
            <View style={{ width: 48 }} />
            <T w={600} s={13} c="#fff" one>{note.text}</T>
          </Animated.View>
        ) : (
          <View style={s.center}>
            <T w={600} s={13} c="#fff" one onLayout={(e: any) => setTextWidth(e.nativeEvent.layout.width)}>{note.text}</T>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: colors.brand, paddingVertical: 7, overflow: 'hidden' },
  track: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center' },
});
