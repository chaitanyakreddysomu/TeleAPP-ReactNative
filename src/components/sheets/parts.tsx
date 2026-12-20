import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';

import { ease, once } from '@/lib/motion';
import { closeSheet } from '@/lib/store';
import { colors } from '@/theme';

import { Solid } from '../Icon';
import { Round } from '../kit';

/** Soft light in the series colour at the top of a popup. */
export const Glow = ({ color }: { color: string }) => (
  <Image source={require('@/assets/images/glow.png')} tintColor={color} contentFit="fill" style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]} />
);

export const CloseX = () => (
  <Round icon="close" size={42} bg="#00000040" label="Close" onPress={closeSheet} style={{ position: 'absolute', right: 16, top: 16, zIndex: 2 }} />
);

const BITS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + 0.2;
  const far = 138 + ((i * 37) % 62);
  const x = Math.cos(angle) * far;
  const y = Math.sin(angle) * far * 0.86;
  const at = (t: number, opacity: number) => ({
    opacity,
    transform: [{ translateX: x * t }, { translateY: y * t }, { rotate: `${200 * t}deg` }, { scale: 0.3 + 0.7 * Math.min(1, t * 1.6) }],
  });
  const frames: CSSAnimationKeyframes = { '0%': at(0, 0), '2%': at(0.02, 1), '70%': at(0.7, 1), '100%': at(1, 0) };
  return { size: 14 + ((i * 7) % 12), frames };
});

/** Coins and stars flying out from the middle. */
export function Burst({ accent, delay }: { accent: string; delay: number }) {
  return (
    <View style={{ position: 'absolute', left: '50%', top: '50%', pointerEvents: 'none' }}>
      {BITS.map((b, i) => (
        <Animated.View key={i} style={[{ position: 'absolute', left: -b.size / 2, top: -b.size / 2 }, once(b.frames, 1150, delay, ease.burst)]}>
          <Solid name={i % 2 ? 'star' : 'coin'} size={b.size} color={i % 2 ? accent : colors.coin} />
        </Animated.View>
      ))}
    </View>
  );
}
