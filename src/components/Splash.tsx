import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type CSSAnimationKeyframes } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { config } from '@/config';
import { ease, once, riseIn } from '@/lib/motion';
import { useUi } from '@/lib/store';
import { mix, useSpace } from '@/theme';

import { Solid } from './Icon';
import { T } from './kit';

const TILE = 112;
const FLIGHT = Easing.bezier(0.6, 0, 0.15, 1);
const COUNT = 27;
const MID = (COUNT - 1) / 2;
const BARS = Array.from({ length: COUNT }, (_, i) => {
  const o = i - MID;
  const k = Math.exp((-o * o) / 70);
  return {
    x: o * 12,
    height: Math.round(18 + k * 150 * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.1 + 0.6)))),
    delay: Math.abs(o) * 16,
    color: mix('#ffffff', '#18a8ea', (1 - Math.abs(o) / MID) * 85),
  };
});

/* Each bar rises, dances, then slides into the middle and disappears. */
const at = (x: number, scaleY: number) => ({ transform: [{ translateX: x }, { scaleY }] });
const wave = (x: number): CSSAnimationKeyframes => ({
  '0%': { opacity: 1, ...at(x, 0) },
  '20%': { opacity: 1, ...at(x, 1) },
  '36%': { opacity: 1, ...at(x, 0.35) },
  '52%': { opacity: 1, ...at(x, 0.95) },
  '66%': { opacity: 1, ...at(x, 0.5) },
  '92%': { opacity: 1, ...at(x * 0.04, 0.15) },
  '100%': { opacity: 0, ...at(0, 0.1) },
});
const tileIn: CSSAnimationKeyframes = {
  '0%': { opacity: 0, transform: [{ scale: 0 }, { rotate: '-14deg' }] },
  '30%': { opacity: 1, transform: [{ scale: 0.85 }, { rotate: '-5deg' }] },
  '100%': { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }] },
};
const ring: CSSAnimationKeyframes = { '0%': { opacity: 0, transform: [{ scale: 0.9 }] }, '1%': { opacity: 0.8, transform: [{ scale: 0.9 }] }, '100%': { opacity: 0, transform: [{ scale: 2.7 }] } };
const letter: CSSAnimationKeyframes = { from: { transform: [{ translateY: 50 }] }, to: { transform: [{ translateY: 0 }] } };

const leave = () => useUi.getState().splash === 'on' && useUi.setState({ splash: 'out' });
const done = () => useUi.setState({ splash: 'off' });

/** Opening animation. At the end its logo flies into the logo place on Home. */
export function Splash() {
  const phase = useUi((u) => u.splash);
  const still = useReducedMotion();
  useEffect(() => {
    if (phase !== 'on') return;
    const t = setTimeout(still ? done : leave, still ? 900 : 3300);
    return () => clearTimeout(t);
  }, [phase, still]);
  return phase === 'off' ? null : <Scene out={phase === 'out'} />;
}

function Scene({ out }: { out: boolean }) {
  const { width, height } = useWindowDimensions();
  const { top } = useSpace();
  const middle = height * 0.43;
  const fly = useSharedValue(0);

  useEffect(() => {
    if (!out) return;
    fly.set(
      withTiming(1, { duration: 620, easing: FLIGHT }, () => {
        'worklet';
        scheduleOnRN(done);
      }),
    );
  }, [out, fly]);

  // Logo on Home: 40 wide, 20 from the left, 8 below the top space.
  const toX = 40 - width / 2;
  const toY = top + 28 - middle;
  const flight = useAnimatedStyle(() => {
    const t = fly.get();
    return { transform: [{ translateX: toX * t }, { translateY: toY * t }, { scale: 1 + (40 / TILE - 1) * t }] };
  });

  const fade = { opacity: out ? 0 : 1, transitionProperty: 'opacity' as const };
  return (
    <Pressable onPress={leave} accessibilityLabel={`${config.appName} is opening. Tap to skip`} style={[StyleSheet.absoluteFill, { overflow: 'hidden', pointerEvents: out ? 'none' : 'auto' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#060709', transitionDuration: 550, transitionDelay: 80 }, fade]}>
        <Image source={require('@/assets/images/splash-bg.png')} style={{ flex: 1 }} contentFit="fill" />
      </Animated.View>

      <View style={{ position: 'absolute', left: width / 2, top: middle }}>
        {out ? null : (
          <>
            {BARS.map((b) => (
              <Animated.View key={b.x} style={[{ position: 'absolute', left: -3, top: -b.height / 2, width: 6, height: b.height, borderRadius: 3, backgroundColor: b.color }, once(wave(b.x), 1500, b.delay, 'ease-out')]} />
            ))}
            {[1600, 1820, 2040].map((delay) => (
              <Animated.View key={delay} style={[s.ring, once(ring, 1300, delay, 'ease-out')]} />
            ))}
          </>
        )}
        <Animated.View style={flight}>
          <Animated.View style={[s.tile, out ? null : once(tileIn, 620, 1420, ease.pop)]}>
            <Solid name="mic" size={62} color="#008ec4" />
          </Animated.View>
        </Animated.View>
      </View>

      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: middle + 88, alignItems: 'center', transitionDuration: 300 }, fade]}>
        <View style={{ flexDirection: 'row', overflow: 'hidden' }}>
          {[...config.appName].map((c, i) => (
            <Animated.View key={i} style={once(letter, 550, 1780 + i * 28)}>
              <T w={750} s={36} lh={1.3}>{c === ' ' ? '\u00a0' : c}</T>
            </Animated.View>
          ))}
        </View>
        <Animated.View style={once(riseIn, 500, 2300)}>
          <T w={500} s={20} lh={1.45} c="#8fd6f7">{config.appNameTelugu}</T>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tile: { position: 'absolute', left: -TILE / 2, top: -TILE / 2, width: TILE, height: TILE, borderRadius: TILE * 0.3, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', left: -TILE / 2, top: -TILE / 2, width: TILE, height: TILE, borderRadius: 34, borderWidth: 2.5, borderColor: '#3fbdf5' },
});
