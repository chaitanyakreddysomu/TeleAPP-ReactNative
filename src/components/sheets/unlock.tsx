import { Image } from 'expo-image';
import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { getCover } from '@/data/images';
import { episodePrice, episodeSeconds, episodeTitle, getSeries, isAdvance, releaseDay, useSeries } from '@/data/series';
import { isRealSeries } from '@/lib/catalog';
import { ease, once, riseIn } from '@/lib/motion';
import { openCoins, openSeries } from '@/lib/nav';
import { notifyLocal } from '@/lib/notifications';
import { pause, play, usePlayback } from '@/lib/player';
import { closePlayer, closeSheet, openPlayer, openSheet, toast, unlockPrice, useData, useUi, waitingTotal, type Unlock } from '@/lib/store';
import { vibrateFail, vibrateSuccess } from '@/lib/vibrate';
import { alpha, colors, mix } from '@/theme';

import { PaidCard } from '../PaidCard';
import { Solid } from '../Icon';
import { Btn, T, Tap } from '../kit';
import { Burst, CloseX, Glow } from './parts';

/** Shown instead of UnlockSheet when the player runs out of free episodes to auto-play - same upsell card as the episode list's PaidCard, as a popup. */
export function FreeWallSheet({ id }: { id: string }) {
  const s = useSeries(id);
  return (
    <View style={{ paddingTop: 38, paddingHorizontal: 22 }}>
      <Glow color={s.accent} />
      <CloseX />
      <T w={700} s={24} lh={1.15} style={u.mid}>Your free episodes are done</T>
      <T s={16} lh={1.45} c="#ffffffb8" style={[u.mid, { marginTop: 3 }]}>Take premium to keep listening</T>
      <View style={{ marginTop: 32, marginHorizontal: -22 }}>
        <PaidCard s={s} next={s.episodes + 1} />
      </View>
    </View>
  );
}

/** Takes the coins, then shows the unlock animation. */
export async function buyNow(want: Unlock) {
  const before = useData.getState().coins;
  // buy() is async (real series call out to the server) - this must await it
  // instead of testing the Promise itself, which is always truthy and used to
  // show the "unlocked" animation even when the purchase actually failed.
  const ok = await useData.getState().buy(want);
  if (!ok) {
    vibrateFail();
    toast('Could not unlock. Check your coins.');
    return;
  }
  vibrateSuccess();
  if (usePlayback.getState().playing) pause();
  if (want.full) notifyLocal('Thank you for your purchase', `You now own all of ${getSeries(want.id).name}`);
  openSheet({ type: 'won', want, before });
}

export function UnlockSheet({ want }: { want: Unlock }) {
  const [full, setFull] = useState(want.full);
  const coins = useData((d) => d.coins);
  const waiting = useData((d) => waitingTotal(d.waiting));
  const s = useSeries(want.id);
  const choice: Unlock = { ...want, full };
  const price = unlockPrice(choice);
  const missing = price - coins - waiting;

  const pick = (value: boolean) => {
    setFull(value);
    useUi.setState({ want: { ...want, full: value } });
  };
  // Not enough coins: the unlock did not go through.
  const addCoins = () => {
    vibrateFail();
    useUi.setState({ pack: missing });
    openCoins();
  };

  const stillWaiting = () => {
    vibrateFail();
    openSheet({ type: 'review', sent: false });
  };

  return (
    <View style={{ paddingTop: 38, paddingHorizontal: 22 }}>
      <Glow color={s.accent} />
      <CloseX />
      <View style={u.cover}>
        <Image source={getCover(s.id)} style={{ width: 148, height: 148, borderRadius: 24 }} />
        <View style={u.lock}>
          <Solid name="lock" color={colors.dark} />
        </View>
      </View>
      <T w={700} s={26} lh={1.15} style={u.mid}>{full ? s.name : episodeTitle(s, want.n)}</T>
      <T s={16} lh={1.45} c="#ffffffb8" style={[u.mid, { marginTop: 3 }]}>
        {full ? `All ${s.episodes} episodes` : `${s.name} · Ep ${want.n} · ${Math.round(episodeSeconds(s, want.n) / 60)} min`}
      </T>
      {!want.full && isAdvance(s, want.n) ? (
        <T w={600} c={colors.coin} style={[u.mid, { marginTop: 10 }]}>
          {isRealSeries(s.id) ? 'Advance episode' : `Comes out on ${releaseDay(s, want.n)}. Listen to it today.`}
        </T>
      ) : null}
      {/* "Unlock full series" (PaidCard) always opens with want.full already true - that flow is full-series-only, so the episode-vs-full picker only shows when a locked single episode was tapped instead. */}
      {s.fullPrice && !want.full ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }} accessibilityRole="radiogroup">
          <Choice on={!full} accent={s.accent} title="This episode" price={episodePrice(s, want.n)} note={`Ep ${want.n} only`} onPress={() => pick(false)} />
          <Choice on={full} accent={s.accent} title="Full series" price={s.fullPrice} note={`${s.episodes} episodes`} onPress={() => pick(true)} />
        </View>
      ) : null}
      {coins >= price ? (
        <Btn label={`Unlock for ${price} coins`} size={18} bg={s.accent} style={u.cta} onPress={() => buyNow(choice)} />
      ) : missing <= 0 ? (
        <Btn label="Waiting for admin review" size={18} bg={s.accent} style={u.cta} onPress={stillWaiting} />
      ) : (
        <Btn label={`Add ${missing} coins to unlock`} size={18} bg={s.accent} style={u.cta} onPress={addCoins} />
      )}
      <T c="#ffffffa8" style={[u.mid, { marginTop: 13 }]}>{`You have ${coins} coins${waiting ? `, ${waiting} more waiting for review` : ''}`}</T>
    </View>
  );
}

type ChoiceProps = { on: boolean; accent: string; title: string; price: number; note: string; onPress: () => void };
function Choice({ on, accent, title, price, note, onPress }: ChoiceProps) {
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${title}, ${price} coins, ${note}`}
      style={[u.choice, { borderColor: on ? accent : 'transparent', backgroundColor: on ? alpha(accent, 0.18) : '#ffffff0f' }]}
    >
      <T s={14.5} lh={1.25} c={on ? '#fff' : '#ffffffb8'}>{title}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Solid name="coin" size={21} color={colors.coin} />
        <T w={750} s={27} lh={1.2}>{price}</T>
      </View>
      <T s={14.5} lh={1.25} c="#ffffffb8">{note}</T>
    </Tap>
  );
}

/* ---------- unlocked ---------- */
const wake: CSSAnimationKeyframes = { '0%': { transform: [{ scale: 0.9 }] }, '45%': { transform: [{ scale: 1.07 }] }, '100%': { transform: [{ scale: 1 }] } };
const lightUp: CSSAnimationKeyframes = { from: { opacity: 0.6 }, to: { opacity: 0 } };
const lockOut: CSSAnimationKeyframes = {
  '0%': { opacity: 0, transform: [{ scale: 0.5 }] },
  '18%': { opacity: 1, transform: [{ scale: 1 }] },
  '62%': { opacity: 1, transform: [{ scale: 1 }] },
  '80%': { opacity: 1, transform: [{ scale: 1.15 }] },
  '100%': { opacity: 0, transform: [{ scale: 0.4 }] },
};
const shackle: CSSAnimationKeyframes = { from: { transform: [{ translateY: 0 }] }, to: { transform: [{ translateY: -5.1 }] } };
const ring: CSSAnimationKeyframes = {
  '0%': { opacity: 0, transform: [{ scale: 0.94 }] },
  '1%': { opacity: 0.95, transform: [{ scale: 0.94 }] },
  '100%': { opacity: 0, transform: [{ scale: 1.75 }] },
};

export function WonSheet({ want, before }: { want: Unlock; before: number }) {
  const s = useSeries(want.id);
  const path = usePathname();
  const left = useCountdown(before, useData((d) => d.coins));

  const listen = () => {
    closeSheet();
    play(want.id, want.n, 0);
    openPlayer();
  };
  const seeAll = () => {
    useUi.setState({ fresh: want.id });
    if (path !== `/series/${want.id}`) return openSeries(want.id);
    closePlayer();
    closeSheet();
  };

  return (
    <View style={{ paddingTop: 38, paddingHorizontal: 22 }}>
      <Glow color={s.accent} />
      <View style={{ width: 186, height: 186, alignSelf: 'center', marginTop: 26, marginBottom: 30 }}>
        {[620, 800].map((delay) => (
          <Animated.View key={delay} style={[StyleSheet.absoluteFill, { borderRadius: 34, borderWidth: 3, borderColor: s.accent }, once(ring, 1000, delay, 'ease-out')]} />
        ))}
        <Burst accent={s.accent} delay={600} />
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 28, overflow: 'hidden' }, once(wake, 1000, 450)]}>
          <Image source={getCover(s.id)} style={{ flex: 1 }} />
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#07080a' }, once(lightUp, 1000, 450)]} />
        </Animated.View>
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }]}>
          <Animated.View style={[u.bigLock, once(lockOut, 1000, 0, 'ease-out')]}>
            <View style={{ width: 34, height: 34 }}>
              <Animated.View style={[StyleSheet.absoluteFill, once(shackle, 340, 300, ease.pop)]}>
                <Svg width={34} height={34} viewBox="0 0 24 24" fill={colors.dark}>
                  <Path d="M7 11.5V7.5a5 5 0 0 1 10 0v4h-2.2v-4a2.8 2.8 0 0 0-5.6 0v4z" />
                </Svg>
              </Animated.View>
              <Svg width={34} height={34} viewBox="0 0 24 24" fill={colors.dark}>
                <Rect x={5} y={10} width={14} height={11} rx={1.8} />
              </Svg>
            </View>
          </Animated.View>
        </View>
      </View>
      <Animated.View style={once(riseIn, 500, 850)}>
        <T w={700} s={26} lh={1.15} style={u.mid}>{want.full ? `All ${s.episodes} episodes are yours` : 'Episode unlocked'}</T>
        <T s={16} lh={1.45} c="#ffffffb8" style={[u.mid, { marginTop: 3 }]}>{want.full ? s.name : `Ep ${want.n} · ${episodeTitle(s, want.n)}`}</T>
        <T c="#ffffffa8" style={[u.mid, { marginTop: 13 }]}>{`${left} coins left`}</T>
      </Animated.View>
      <Animated.View style={once(riseIn, 500, 1000)}>
        <Btn label={want.full ? 'Start listening' : 'Play now'} size={18} bg={s.accent} icon={<Solid name="play" size={19} color={colors.dark} />} style={u.cta} onPress={listen} />
        {want.full ? <Btn label="See all episodes" size={18} bg={mix('#ffffff', '#181b21', 10)} color="#fff" style={[u.cta, { marginTop: 10 }]} onPress={seeAll} /> : null}
      </Animated.View>
    </View>
  );
}

/** Counts from one number down to another, after the lock has opened. */
function useCountdown(from: number, to: number) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    const start = Date.now() + 900;
    const t = setInterval(() => {
      const k = Math.min(1, Math.max(0, (Date.now() - start) / 600));
      setValue(Math.round(from + (to - from) * k));
      if (k === 1) clearInterval(t);
    }, 33);
    return () => clearInterval(t);
  }, [from, to]);
  return value;
}

const u = StyleSheet.create({
  mid: { textAlign: 'center' },
  cover: { width: 148, height: 148, alignSelf: 'center', marginBottom: 20, borderRadius: 24, boxShadow: '0 22px 44px -14px #000c' },
  lock: { position: 'absolute', right: -14, bottom: -12, width: 50, height: 50, borderRadius: 25, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 18px #0007' },
  bigLock: { width: 74, height: 74, borderRadius: 37, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  choice: { flex: 1, borderRadius: 20, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 11, borderWidth: 2 },
  cta: { height: 56, marginTop: 22 },
});
