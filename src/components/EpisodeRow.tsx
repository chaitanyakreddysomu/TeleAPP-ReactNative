import { Image } from 'expo-image';
import { Pause, Play } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';

import { config } from '@/config';
import { getCover } from '@/data/images';
import { episodeCoverOverride, episodePrice, episodeSeconds, episodeTitle, isAdvance, releaseDay, type Series } from '@/data/series';
import { isRealSeries } from '@/lib/catalog';
import { openEpisode, usePlayback } from '@/lib/player';
import { isOpen, useData } from '@/lib/store';
import { colors } from '@/theme';

import { Solid } from './Icon';
import { T, Tap } from './kit';

/** Locked covers look grey and dim. */
const dim = (Platform.OS === 'web' ? { filter: 'saturate(0.2) brightness(0.6)' } : { filter: [{ saturate: 0.2 }, { brightness: 0.6 }] }) as ViewStyle;

const bounce: CSSAnimationKeyframes = { from: { transform: [{ scaleY: 0.25 }] }, to: { transform: [{ scaleY: 1 }] } };
function Bars() {
  const playing = usePlayback((p) => p.playing);
  return (
    <View style={{ flexDirection: 'row', gap: 3, height: 18 }}>
      {[0, -500, -250].map((delay) => (
        <Animated.View
          key={delay}
          style={{ width: 3.5, height: 18, borderRadius: 2, backgroundColor: '#fff', transformOrigin: 'bottom', animationName: bounce, animationDuration: 900, animationDelay: delay, animationIterationCount: 'infinite', animationDirection: 'alternate', animationPlayState: playing ? 'running' : 'paused' }}
        />
      ))}
    </View>
  );
}

const rise: CSSAnimationKeyframes = { from: { opacity: 0, transform: [{ translateY: 26 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };

type Props = {
  s: Series;
  n: number;
  /** Second line. When set, the first line also shows the series name. */
  note?: string;
  /** Replaces the duration/free-or-advance second line without touching the title - unlike `note`, which also prefixes the title with the series name. Used for a membership's episodes, which keep their own file name as the title. */
  sub?: string;
  /** Replaces the download or price button. Pass null for nothing. */
  right?: ReactNode;
  /** Place in the list, to slide rows in one after another. */
  rise?: number;
  /** Runs just before the episode opens. */
  onOpen?: () => void;
};
export function EpisodeRow({ s, n, note, sub, right, rise: order, onOpen }: Props) {
  const open = useData((d) => isOpen(d, s.id, n));
  const done = useData((d) => d.progress.find((x) => x.id === s.id && x.n === n)?.p ?? 0);
  const now = usePlayback((p) => p.now?.id === s.id && p.now.n === n);
  // A plain `usePlayback((p) => p.playing)` here would re-render every
  // mounted row (there can be dozens on screen) on every single play/pause
  // tap, since that selector's return value changes for all of them at once.
  // Gating it on `now` first means every row except the one actually playing
  // keeps returning `false` before and after, so zustand bails out for them.
  const playingHere = usePlayback((p) => !!p.now && p.now.id === s.id && p.now.n === n && p.playing);
  const play = () => {
    onOpen?.();
    openEpisode(s.id, n);
  };

  const row = (
    <View style={r.row}>
      <Tap onPress={play} shrink={0.98} style={r.go} accessibilityLabel={`${open ? 'Play' : 'Unlock'} ${s.name}, episode ${n}, ${episodeTitle(s, n)}`}>
        <View style={r.thumb}>
          <View style={[StyleSheet.absoluteFill, !open && dim]}>
            <Image source={episodeCoverOverride(s, n) ?? getCover(s.id)} style={{ width: 58, height: 58 }} />
          </View>
          {now || !open ? <View style={r.shade}>{now ? <Bars /> : <Solid name="lock" />}</View> : null}
        </View>
        <View style={{ flex: 1 }}>
          <T w={600} s={16} lh={1.25} one c={now ? s.accent : colors.ink}>
            {/* A real episode's title already comes from its own filename (which already names the episode number), so "Ep N ·" in front would just repeat it - sample titles don't, so they still need it. */}
            {note ? `${s.name}, Ep ${n}` : isRealSeries(s.id) ? episodeTitle(s, n) : `Ep ${n} · ${episodeTitle(s, n)}`}
          </T>
          <T s={13.5} lh={1.4} one c={colors.mute}>
            {note ??
              sub ??
              `${Math.round(episodeSeconds(s, n) / 60)} min${
                n <= config.freeEpisodes ? ' · Free' : isAdvance(s, n) ? (isRealSeries(s.id) ? ' · Advance episode' : ` · Out on ${releaseDay(s, n)}`) : ''
              }`}
          </T>
          {done > 0 && !note ? (
            <View style={r.track}>
              <View style={{ height: 3, width: `${done * 100}%`, backgroundColor: s.accent, borderRadius: 2 }} />
            </View>
          ) : null}
        </View>
      </Tap>
      {right !== undefined ? (
        right
      ) : open ? (
        <Tap style={r.side} accessibilityLabel={playingHere ? 'Pause' : 'Play'} onPress={play}>
          {playingHere ? (
            <Pause size={26} color={s.accent} fill={s.accent} />
          ) : (
            <Play size={26} color={now ? s.accent : colors.ink} fill={now ? s.accent : colors.ink} />
          )}
        </Tap>
      ) : (
        <Tap style={r.price} onPress={play} accessibilityLabel={`${episodePrice(s, n)} coins`}>
          <Solid name="coin" size={17} color={colors.coin} />
          <T w={700} c={colors.coin}>{episodePrice(s, n)}</T>
        </Tap>
      )}
    </View>
  );
  if (order === undefined) return row;
  return (
    <Animated.View style={{ animationName: rise, animationDuration: 500, animationDelay: order * 55, animationFillMode: 'both', animationTimingFunction: 'ease-out' }}>{row}</Animated.View>
  );
}

const r = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 20 },
  go: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13 },
  thumb: { width: 58, height: 58, borderRadius: 11, overflow: 'hidden' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#00000066' },
  track: { height: 3, borderRadius: 2, backgroundColor: '#ffffff24', marginTop: 6, overflow: 'hidden' },
  side: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  price: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingLeft: 8, paddingRight: 12, borderRadius: 17, backgroundColor: '#f3c34e21' },
});
