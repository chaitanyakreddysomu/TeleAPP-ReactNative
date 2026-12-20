import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion, type CSSAnimationKeyframes } from 'react-native-reanimated';

import { config } from '@/config';
import { covers } from '@/data/images';
import { alpha, colors, useSpace } from '@/theme';

import { HeaderLogo } from '../HeaderLogo';
import { Btn, T } from '../kit';

/* Three columns of covers that drift slowly up and down. */
const WALL = [
  ['sita', 'agni', 'mettu', 'kala', 'monsoon'],
  ['level', 'rani', 'naga', 'harbour', 'sita'],
  ['kala', 'monsoon', 'harbour', 'agni', 'level'],
];
const GAP = 12;
const drift = (by: number): CSSAnimationKeyframes => ({ from: { transform: [{ translateY: by }] }, to: { transform: [{ translateY: -by }] } });
const up = drift(46);
const down = drift(-46);

export function GetStarted({ onStart }: { onStart: () => void }) {
  const { width, height } = useWindowDimensions();
  const { top, dockBottom } = useSpace();
  const still = useReducedMotion();
  const size = Math.round((width * 1.3 - GAP * 2) / 3);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[g.wall, { left: -width * 0.15, top: height * 0.3 - size * 2.5 - GAP * 2 }]}>
        {WALL.map((column, c) => (
          <Animated.View
            key={c}
            style={[
              { gap: GAP, marginTop: c === 1 ? -size * 0.45 : 0 },
              still ? null : { animationName: c === 1 ? down : up, animationDuration: 15000, animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' },
            ]}
          >
            {column.map((id) => (
              <Image key={id} source={covers[id]} style={{ width: size, height: size, borderRadius: 18 }} />
            ))}
          </Animated.View>
        ))}
      </View>
      <LinearGradient colors={[alpha(colors.bg, 0.92), alpha(colors.bg, 0)]} style={[g.fade, { top: 0, height: top + 110 }]} />
      <LinearGradient colors={[alpha(colors.bg, 0), alpha(colors.bg, 0.94), colors.bg]} locations={[0, 0.48, 0.66]} style={[g.fade, { bottom: 0, height: height * 0.72 }]} />

      <View style={[g.header, { top: top + 8 }]}>
        <HeaderLogo />
        <T w={700} s={17}>{config.appName}</T>
      </View>

      <View style={[g.bottom, { paddingBottom: dockBottom + 10 }]}>
        <T w={750} s={38} lh={1.12} style={{ letterSpacing: -0.4 }} accessibilityRole="header">Telugu stories you can listen to</T>
        <T s={17} lh={1.45} c="#c3c8d1" style={{ marginTop: 12, marginBottom: 26 }}>Fantasy, romance, horror and more. New episodes every day.</T>
        <Btn label="Get started" size={18} bg={colors.brand} color="#02151f" onPress={onStart} style={{ height: 58, borderRadius: 29 }} />
      </View>
    </View>
  );
}

const g = StyleSheet.create({
  wall: { position: 'absolute', flexDirection: 'row', gap: GAP, transform: [{ rotate: '-9deg' }] },
  fade: { position: 'absolute', left: 0, right: 0, pointerEvents: 'none' },
  header: { position: 'absolute', left: 20, right: 20, height: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
});
