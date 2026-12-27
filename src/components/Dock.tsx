import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { getCover } from '@/data/images';
import { episodeCoverOverride, episodeTitle, useSeries } from '@/data/series';
import { isRealSeries } from '@/lib/catalog';
import { once, riseIn } from '@/lib/motion';
import { closeMini, skipEpisode, skipSeconds, togglePlay, usePlayback } from '@/lib/player';
import { openPlayer } from '@/lib/store';
import { endSwipe, startSwipe } from '@/lib/swipe';
import { alpha, colors, mix, useSpace } from '@/theme';

import { scheduleOnRN } from 'react-native-worklets';

import { Icon, Solid, type LineIcon } from './Icon';
import { T, Tap } from './kit';
import { SlidePill, type PillHandle } from './SlidePill';

const TABS: { route: string; label: string; icon: LineIcon }[] = [
  { route: '(home)', label: 'Home', icon: 'home' },
  { route: '(library)', label: 'Library', icon: 'library' },
  { route: '(profile)', label: 'Profile', icon: 'user' },
];

/** Floating bottom bar: mini player, three tabs and the round search button. */
export function Dock({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { dockBottom } = useSpace();
  const active = state.routes[state.index].name;
  const index = TABS.findIndex((t) => t.route === active);
  const [pill, setPill] = useState<PillHandle | null>(null);

  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (active === name || event.defaultPrevented) return;
    // Start the slide now, without waiting for the next screen to load.
    pill?.moveTo(TABS.findIndex((t) => t.route === name));
    navigateToTab(route.key);
  };

  return (
    <View style={[d.dock, { paddingBottom: dockBottom }]} pointerEvents="box-none">
      <LinearGradient colors={[alpha(colors.bg, 0), alpha(colors.bg, 0.95), alpha(colors.bg, 0.95)]} locations={[0, 0.46, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <MiniPlayer />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={d.nav}>
          <SlidePill index={index} count={TABS.length} color="#3b3e45" inset={5} onHandle={setPill} />
          {TABS.map((t) => {
            const on = active === t.route;
            return (
              <Tap key={t.route} onPress={() => go(t.route)} accessibilityLabel={t.label} accessibilityState={{ selected: on }} style={d.tab}>
                <Icon name={t.icon} size={24} width={1.7} color={on ? '#fff' : '#c9ccd3'} />
                <T w={550} s={13.5} lh={1.15} c={on ? '#fff' : '#c9ccd3'}>{t.label}</T>
              </Tap>
            );
          })}
        </View>
        <Tap onPress={() => go('(search)')} accessibilityLabel="Search" shrink={0.93} style={d.find}>
          <Icon name="search" size={27} color={colors.dark} />
        </Tap>
      </View>
    </View>
  );
}

const RING = 2 * Math.PI * 21;
function MiniPlayer() {
  const now = usePlayback((p) => p.now);
  return now ? <MiniBar id={now.id} n={now.n} /> : null;
}

/** Swipe it to the left or to the right to stop and close it. */
function MiniBar({ id, n }: { id: string; n: number }) {
  const s = useSeries(id);
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const swipe = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-16, 16],
    onActivate: () => {
      'worklet';
      scheduleOnRN(startSwipe);
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(endSwipe);
    },
    onUpdate: (e) => {
      'worklet';
      x.set(e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      const far = Math.abs(e.translationX) > width * 0.28;
      const fast = Math.abs(e.velocityX) > 700 && e.velocityX * e.translationX > 0;
      if (e.canceled || (!far && !fast)) {
        x.set(withSpring(0, { damping: 20, stiffness: 220 }));
        return;
      }
      const out = e.translationX < 0 ? -width : width;
      x.set(
        withTiming(out, { duration: 220, easing: Easing.out(Easing.quad) }, (done) => {
          'worklet';
          if (done) scheduleOnRN(closeMini);
        }),
      );
    },
  });
  const moving = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(x.get()), [0, width * 0.9], [1, 0.1], 'clamp'),
    transform: [{ translateX: x.get() }],
  }));

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View style={moving} accessibilityActions={[{ name: 'escape', label: 'Close player' }]} onAccessibilityAction={closeMini}>
        <Animated.View style={[d.mini, { backgroundColor: mix(s.deep, '#23262d', 70) }, once(riseIn, 320)]}>
          <Tap onPress={openPlayer} shrink={0.98} accessibilityLabel="Open player" style={d.miniOpen}>
            <Image source={episodeCoverOverride(s, n) ?? getCover(s.id)} style={{ width: 48, height: 48, borderRadius: 24 }} />
            <View style={{ flex: 1 }}>
              <T w={650} s={15.5} lh={1.2} one>{isRealSeries(s.id) ? episodeTitle(s, n) : `Ep ${n} · ${episodeTitle(s, n)}`}</T>
              <T s={13} lh={1.25} one c="#ffffffb5">{s.name}</T>
            </View>
          </Tap>
          <EpisodeButton by={-1} />
          <PlayRing accent={s.accent} />
          <EpisodeButton by={1} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

function PlayRing({ accent }: { accent: string }) {
  const playing = usePlayback((p) => p.playing);
  const part = usePlayback((p) => Math.max(0.002, Math.min(1, p.time / p.duration)));
  return (
    <Tap onPress={togglePlay} accessibilityLabel={playing ? 'Pause' : 'Play'} style={d.ring}>
      <Svg width={48} height={48} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={24} cy={24} r={21} stroke="#ffffff2b" strokeWidth={3} fill="none" />
        <Circle cx={24} cy={24} r={21} stroke={accent} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={[part * RING, RING]} />
      </Svg>
      <Solid name={playing ? 'pause' : 'play'} />
    </Tap>
  );
}

/** Back or forward 10 seconds. */
export function SkipButton({ by, big }: { by: 10 | -10; big?: boolean }) {
  return (
    <Tap onPress={() => skipSeconds(by)} accessibilityLabel={by > 0 ? 'Forward 10 seconds' : 'Back 10 seconds'} style={big ? d.skipBig : d.skip}>
      <T w={750} s={big ? 17 : 14.5} lh={1.2}>{by > 0 ? '+10' : '-10'}</T>
    </Tap>
  );
}

/** Previous or next episode, for the mini player. */
function EpisodeButton({ by }: { by: 1 | -1 }) {
  return (
    <Tap onPress={() => skipEpisode(by)} accessibilityLabel={by > 0 ? 'Next episode' : 'Previous episode'} style={d.skip}>
      <Solid name={by > 0 ? 'nextTrack' : 'prevTrack'} size={22} />
    </Tap>
  );
}

const d = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 44, paddingHorizontal: 14 },
  nav: { flex: 1, flexDirection: 'row', backgroundColor: '#17181b', borderRadius: 36, padding: 5, borderWidth: 1, borderColor: '#ffffff0f', height: 70 },
  tab: { flex: 1, borderRadius: 30, alignItems: 'center', justifyContent: 'center', gap: 3 },
  find: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 6, marginBottom: 8, borderRadius: 32, borderWidth: 1, borderColor: '#ffffff17' },
  miniOpen: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  ring: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  skip: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  skipBig: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
