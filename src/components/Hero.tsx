import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { getArt } from '@/data/images';
import { FEATURED, getAllSeries, useGetSeries, useSeries, type Series } from '@/data/series';
import { useAllSeries, useAppConfig } from '@/lib/catalog';
import { openSeries } from '@/lib/nav';
import { resumeSeries } from '@/lib/player';
import { toast, useData, useUi } from '@/lib/store';
import { alpha, colors, mix, useSpace } from '@/theme';

import { Solid } from './Icon';
import { Btn, Heart, Round, T } from './kit';

const HERO_HEIGHT = 556;
const show = (i: number, length: number) => useUi.setState({ featured: (i + length) % length });

/**
 * The admin's hero picks (see AdminDashboard's Hero Banner) when there are
 * any and the real series list has loaded - otherwise the first 5 real
 * series, or the sample FEATURED picks before anything's loaded.
 */
function featuredIds(real: Series[], heroIds: string[]) {
  if (real.length) {
    const byId = new Map(real.map((s) => [s.id, s]));
    const picked = heroIds.filter((id) => byId.has(id));
    if (picked.length) return picked;
    return real.slice(0, 5).map((s) => s.id);
  }
  return FEATURED;
}

const createSwipe = () =>
  PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 40) show(useUi.getState().featured + (g.dx < 0 ? 1 : -1), featuredIds(getAllSeries(), useAppConfig.getState().heroIds).length);
    },
  });

export function Hero({ active }: { active: boolean }) {
  const { top } = useSpace();
  const getSeries = useGetSeries();
  const heroIds = useAppConfig((c) => c.heroIds);
  const featured = featuredIds(useAllSeries(), heroIds);
  const index = useUi((u) => u.featured) % featured.length;
  const ready = useUi((u) => u.splash === 'off');
  const still = useReducedMotion();
  const [swipe] = useState(createSwipe);
  const s = getSeries(featured[index]);

  // Change the picture every 7 seconds while Home is on screen.
  useEffect(() => {
    if (!active || still || !ready) return;
    const t = setTimeout(() => show(index + 1, featured.length), 7000);
    return () => clearTimeout(t);
  }, [active, index, still, ready, featured.length]);

  return (
    <View style={{ height: HERO_HEIGHT }} {...swipe.panHandlers}>
      {featured.map((id, i) => (
        <Slide key={id} id={id} on={i === index} artTop={top + 30} />
      ))}
      <LinearGradient colors={[alpha(colors.bg, 0), colors.bg, colors.bg]} locations={[0.42, 0.87, 1]} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]} />
      <View style={h.content}>
        <Pressable onPress={() => openSeries(s.id)} accessibilityRole="button" accessibilityLabel={`Open ${s.name}`} style={h.openHit} />
        <T w={500} c="#ffffffc9">{`${s.genre ? `${s.genre} · ` : ''}${s.episodes} episodes`}</T>
        <View style={h.actions}>
          <Btn label="Play" onPress={() => resumeSeries(s.id)} icon={<Solid name="play" size={19} color={colors.dark} />} />
          <Round label="Favourite" onPress={() => toast(useData.getState().toggleSaved(s.id) ? 'Added to Favourites' : 'Removed from Favourites')}>
            <Heart id={s.id} />
          </Round>
        </View>
        <View style={h.dots}>
          {featured.map((id, i) => (
            <Pressable key={id} onPress={() => show(i, featured.length)} hitSlop={6} accessibilityRole="button" accessibilityLabel={getSeries(id).name} style={h.dotHit}>
              <Animated.View
                style={{ height: 4, borderRadius: 2, width: i === index ? 26 : 8, backgroundColor: i === index ? s.accent : '#ffffff4a', transitionProperty: ['width', 'backgroundColor'], transitionDuration: 300 }}
              />
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

function Slide({ id, on, artTop }: { id: string; on: boolean; artTop: number }) {
  const tint = mix(useSeries(id).accent, colors.bg, 26);
  // Colour of the background where the picture starts, so its top edge disappears.
  const edge = mix(tint, colors.bg, 100 - (artTop / (HERO_HEIGHT * 0.6)) * 100);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { pointerEvents: 'none', opacity: on ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 900 }]}>
      <LinearGradient colors={[tint, colors.bg, colors.bg]} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: artTop, bottom: 66, overflow: 'hidden' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: on ? 1 : 1.06 }], transitionProperty: 'transform', transitionDuration: 6000, transitionTimingFunction: 'ease-out' }]}>
          <Image source={getArt(id)} style={{ flex: 1 }} contentFit="cover" contentPosition="top" />
        </Animated.View>
        <LinearGradient colors={[edge, alpha(edge, 0)]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 84 }} />
      </View>
    </Animated.View>
  );
}

const h = StyleSheet.create({
  content: { position: 'absolute', left: 20, right: 20, bottom: 0, alignItems: 'center' },
  openHit: { position: 'absolute', left: 0, right: 0, top: -140, height: 140 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 18 },
  dots: { flexDirection: 'row', gap: 6 },
  dotHit: { height: 18, justifyContent: 'center' },
});
