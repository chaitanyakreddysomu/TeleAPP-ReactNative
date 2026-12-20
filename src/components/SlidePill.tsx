import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

export type PillHandle = { moveTo: (index: number) => void };
type Props = {
  /** Selected tab, or -1 to hide the highlight. */
  index: number;
  count: number;
  color: string;
  /** Space between the bar edge and the highlight. */
  inset: number;
  onHandle?: (h: PillHandle) => void;
};

/**
 * Highlight behind the selected tab. It travels to the next tab: the front edge
 * leaves first and the back edge follows, so it stretches on the way.
 * Put it as the first child of the bar.
 */
export function SlidePill({ index, count, color, inset, onHandle }: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const show = useSharedValue(index < 0 ? 0 : 1);
  const at = useRef(-1);
  const tab = size.width / count;

  useEffect(() => {
    if (!tab) return;
    const moveTo = (to: number) => {
      show.set(withTiming(to < 0 ? 0 : 1, { duration: 220 }));
      const from = at.current;
      if (to < 0 || to === from) return;
      at.current = to;
      if (from < 0) {
        left.set(to * tab);
        right.set((to + 1) * tab);
        return;
      }
      const front = { duration: 300, easing: Easing.out(Easing.cubic) };
      const back = { duration: 460, easing: Easing.out(Easing.cubic) };
      left.set(withTiming(to * tab, to < from ? front : back));
      right.set(withTiming((to + 1) * tab, to > from ? front : back));
    };
    moveTo(index);
    onHandle?.({ moveTo });
  }, [index, tab, left, right, show, onHandle]);

  const style = useAnimatedStyle(() => ({ left: left.get(), width: Math.max(0, right.get() - left.get()), opacity: show.get() }));
  return (
    <View
      style={{ position: 'absolute', left: inset, right: inset, top: inset, bottom: inset, pointerEvents: 'none' }}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <Animated.View style={[s.pill, { borderRadius: size.height / 2, backgroundColor: color }, style]} />
    </View>
  );
}

const s = StyleSheet.create({ pill: { position: 'absolute', top: 0, bottom: 0 } });
