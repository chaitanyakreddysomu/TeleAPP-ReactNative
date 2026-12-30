import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Repeat as RepeatIcon, Repeat1 } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, type CSSAnimationKeyframes } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { getCover } from '@/data/images';
import { episodeCoverOverride, episodeFileNumber, episodeTitle, isAdvance, useGetSeries } from '@/data/series';
import { ease, once } from '@/lib/motion';
import { clock, seekTo, skipEpisode, togglePlay, usePlayback } from '@/lib/player';
import { closePlayer, openSheet, toast, useData, useUi } from '@/lib/store';
import { isSwiping, useSlideUpPanel } from '@/lib/swipe';
import { colors, mix, useSpace } from '@/theme';

import { SkipButton } from './Dock';
import { Icon, Solid } from './Icon';
import { Heart, Round, T, Tap } from './kit';

/** Full screen player. It slides up over everything. Swipe down to close it. */
export function Player() {
  const now = usePlayback((p) => p.now);
  return now ? <Panel id={now.id} n={now.n} /> : null;
}

function Panel({ id, n }: Episode) {
  const open = useUi((u) => u.playerOpen);
  const { y, pan, panelStyle } = useSlideUpPanel(open, closePlayer, 420);
  const corners = useAnimatedStyle(() => {
    const corner = Math.min(30, y.get() / 2);
    return { borderTopLeftRadius: corner, borderTopRightRadius: corner };
  });

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (useUi.getState().sheet) return false;
      closePlayer();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessibilityViewIsModal={open}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        style={[StyleSheet.absoluteFill, { pointerEvents: open ? 'auto' : 'none', overflow: 'hidden' }, corners, panelStyle]}
      >
        <Content id={id} n={n} />
      </Animated.View>
    </GestureDetector>
  );
}

function Content({ id, n }: { id: string; n: number }) {
  const getSeries = useGetSeries();
  const s = getSeries(id);
  const { top, dockBottom } = useSpace();
  const { width, height } = useWindowDimensions();
  const small = height < 720;
  const playing = usePlayback((p) => p.playing);
  const speed = usePlayback((p) => p.speed);
  const sleep = usePlayback((p) => p.sleepMinutes);
  const repeat = usePlayback((p) => p.repeat);
  const cover = Math.min(width - 48, 310, small ? height * 0.38 : 310);

  return (
    <View style={{ flex: 1, backgroundColor: '#08090b' }}>
      <LinearGradient colors={[mix(s.accent, '#0a0b0d', 46), s.deep, '#08090b']} locations={[0, 0.58, 1]} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, paddingTop: top + 6, paddingHorizontal: 24, paddingBottom: small ? 14 : Math.max(28, dockBottom) }}>
        <View>
          <View style={p.head}>
            <Round icon="down" size={42} bg="#00000038" label="Close player" onPress={closePlayer} />
            <T w={600}>{isAdvance(s, n) ? `Advance episode ${episodeFileNumber(s, n)}` : `Episode ${n} of ${s.episodes}`}</T>
            <View style={{ width: 42 }} />
          </View>
          <Animated.View
            style={{ alignSelf: 'center', marginTop: small ? 12 : 24, marginBottom: small ? 16 : 26, transform: [{ scale: playing ? 1 : 0.92 }], transitionProperty: 'transform', transitionDuration: 500, transitionTimingFunction: ease.out }}
          >
            <Turn id={id} n={n} distance={width} style={{ width: cover, height: cover }}>
              {(e) => (
                <View style={{ borderRadius: 24, boxShadow: '0 30px 50px -16px #000c' }}>
                  <Image
                    source={episodeCoverOverride(getSeries(e.id), e.n) ?? getCover(e.id)}
                    style={{ width: cover, height: cover, borderRadius: 24 }}
                    accessibilityLabel={getSeries(e.id).name}
                  />
                </View>
              )}
            </Turn>
          </Animated.View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Turn id={id} n={n} distance={90} style={{ flex: 1 }}>
            {(e) => {
              const series = getSeries(e.id);
              return (
                <>
                  <T w={700} s={25} lh={1.15} one>{episodeTitle(series, e.n)}</T>
                  <T s={16} one c="#ffffffb8">{series.name}</T>
                </>
              );
            }}
          </Turn>
          <Round label="Favourite" onPress={() => toast(useData.getState().toggleSaved(id) ? 'Added to Favourites' : 'Removed from Favourites')}>
            <Heart id={id} />
          </Round>
        </View>

        <Wave accent={s.accent} small={small} />

        <View style={[p.controls, small && { marginTop: 4, marginBottom: 10 }]}>
          <Tap style={p.control} onPress={() => skipEpisode(-1)} accessibilityLabel="Previous episode">
            <Solid name="prevTrack" size={28} />
          </Tap>
          <SkipButton by={-10} big />
          <Tap style={p.play} onPress={togglePlay} accessibilityLabel={playing ? 'Pause' : 'Play'}>
            <Solid name={playing ? 'pause' : 'play'} size={32} color={colors.dark} />
          </Tap>
          <SkipButton by={10} big />
          <Tap style={p.control} onPress={() => skipEpisode(1)} accessibilityLabel="Next episode">
            <Solid name="nextTrack" size={28} />
          </Tap>
        </View>

        <View style={p.extras}>
          <Tap style={p.extra} onPress={() => openSheet({ type: 'speed' })} accessibilityLabel={`Speed ${speed}x`}>
            <T w={700} s={17} lh={1.3} c={speed === 1 ? colors.ink : s.accent}>{`${speed}x`}</T>
            <T s={13} lh={1.15} c={speed === 1 ? '#ffffffcf' : s.accent}>Speed</T>
          </Tap>
          <Extra icon={(c) => <Icon name="moon" color={c} />} label={sleep ? `${sleep} min` : 'Sleep'} color={sleep ? s.accent : undefined} onPress={() => openSheet({ type: 'sleep' })} />
          <Extra
            icon={(c) => (repeat === 'track' ? <Repeat1 size={22} color={c} /> : <RepeatIcon size={22} color={c} />)}
            label={REPEAT_LABEL[repeat]}
            color={repeat === 'off' ? undefined : s.accent}
            onPress={() => openSheet({ type: 'repeat' })}
          />
          <Extra icon={(c) => <Icon name="list" color={c} />} label="Episodes" onPress={() => openSheet({ type: 'episodes' })} />
        </View>
      </View>
    </View>
  );
}

const REPEAT_LABEL = { off: 'Repeat', track: 'Track', list: 'List' };

type Episode = { id: string; n: number };
type TurnProps = Episode & { distance: number; style: ViewStyle; children: (e: Episode) => ReactNode };
/**
 * Next and previous animation: the old episode slides out on one side
 * while the new one comes in from the other side.
 */
function Turn({ id, n, distance, style, children }: TurnProps) {
  const direction = usePlayback((p) => p.direction);
  const [turn, setTurn] = useState<{ now: Episode; old: Episode | null; way: number }>({ now: { id, n }, old: null, way: 1 });
  if (turn.now.id !== id || turn.now.n !== n) setTurn({ now: { id, n }, old: turn.now, way: direction });

  const { now, old, way } = turn;
  const key = (e: Episode) => `${e.id}:${e.n}`;
  return (
    <View style={style}>
      {old ? (
        <Animated.View key={`out-${key(old)}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[p.turnOld, once(move(0, -way * distance, 1, 0), 360, 0, ease.out)]}>
          {children(old)}
        </Animated.View>
      ) : null}
      <Animated.View key={`in-${key(now)}`} style={old ? once(move(way * distance, 0, 0, 1), 440, 40, ease.out) : null}>
        {children(now)}
      </Animated.View>
    </View>
  );
}
const move = (from: number, to: number, opacityFrom: number, opacityTo: number): CSSAnimationKeyframes => ({
  from: { opacity: opacityFrom, transform: [{ translateX: from }, { scale: from ? 0.86 : 1 }] },
  to: { opacity: opacityTo, transform: [{ translateX: to }, { scale: to ? 0.86 : 1 }] },
});

function Extra({ icon, label, color, onPress }: { icon: (color: string) => ReactNode; label: string; color?: string; onPress: () => void }) {
  return (
    <Tap style={p.extra} onPress={onPress} accessibilityLabel={label}>
      {icon(color ?? '#ffffffcf')}
      <T s={13} lh={1.15} c={color ?? '#ffffffcf'}>{label}</T>
    </Tap>
  );
}

/* Sound wave: one grey layer, and one coloured layer cut at the current time. */
const BARS = Array.from({ length: 54 }, (_, i) => 0.22 + 0.78 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43 + 1)));
const WAVE = BARS.map((h, i) => {
  const x = i * 6 + 1;
  const half = Math.max(1.9, h * 28);
  return `M${x} ${32 - half}a1.8 1.8 0 0 1 3.6 0V${28 + half}a1.8 1.8 0 0 1 -3.6 0z`;
}).join('');

function Wave({ accent, small }: { accent: string; small: boolean }) {
  const time = usePlayback((p) => p.time);
  const duration = usePlayback((p) => p.duration);
  const [width, setWidth] = useState(0);
  const [start, setStart] = useState(0);
  const height = small ? 48 : 60;
  const seek = (e: GestureResponderEvent) => {
    if (width && !isSwiping()) seekTo(Math.max(0, Math.min(1, e.nativeEvent.locationX / width)) * duration);
  };
  const layer = (fill: string) => (
    <Svg width={width} height={height} viewBox="0 0 324 60" preserveAspectRatio="none">
      <Path d={WAVE} fill={fill} />
    </Svg>
  );
  return (
    <View style={{ marginTop: small ? 10 : 20 }}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Position"
        accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(time), text: clock(time) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => seekTo(time + (e.nativeEvent.actionName === 'increment' ? 10 : -10))}
        style={{ height, cursor: 'pointer' }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => setStart(e.nativeEvent.pageX)}
        onResponderMove={(e) => Math.abs(e.nativeEvent.pageX - start) > 8 && seek(e)}
        onResponderRelease={seek}
      >
        {width ? (
          <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
            {layer('#ffffff40')}
            <View style={{ position: 'absolute', left: 0, top: 0, height, width: Math.min(1, time / duration) * width, overflow: 'hidden' }}>{layer(accent)}</View>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <T w={550} s={14} c="#ffffffb8" style={{ fontVariant: ['tabular-nums'] }}>{clock(time)}</T>
        <T w={550} s={14} c="#ffffffb8" style={{ fontVariant: ['tabular-nums'] }}>{`-${clock(duration - time)}`}</T>
      </View>
    </View>
  );
}

const p = StyleSheet.create({
  turnOld: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 18 },
  control: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  play: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  extras: { flexDirection: 'row', marginTop: 'auto', padding: 8, borderRadius: 20, backgroundColor: '#0000003d' },
  extra: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
