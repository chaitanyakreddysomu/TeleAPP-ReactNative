import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Repeat as RepeatIcon, Repeat1 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { config } from '@/config';
import { getCover } from '@/data/images';
import { useGetSeries, useSeries, lastEpisode } from '@/data/series';
import { api } from '@/lib/api';
import { isRealSeries, realEpisodes } from '@/lib/catalog';
import { clearCache, formatSize, useCacheSize } from '@/lib/downloads';
import { setRepeat, setSleep, setSpeed, usePlayback, type Repeat } from '@/lib/player';
import { closeSheet, isOpen, previewCount, toast, useData } from '@/lib/store';
import { colors } from '@/theme';

import { EpisodeRow } from '../EpisodeRow';
import { Icon } from '../Icon';
import { Btn, T, Tap } from '../kit';
import { PaidCard } from '../PaidCard';

const Head = ({ title, text }: { title: string; text: string }) => (
  <>
    <T w={700} s={24} lh={1.2} style={{ paddingHorizontal: 22 }}>{title}</T>
    <T s={16} lh={1.45} c={colors.mute} style={{ paddingHorizontal: 22, marginTop: 6, marginBottom: 20 }}>{text}</T>
  </>
);

type OptionsProps<V> = { title: string; text: string; items: { value: V; label: string; icon?: (color: string) => ReactNode }[]; current: V; onPick: (value: V) => void };
/** A short list where one line is selected. */
function Options<V extends string | number>({ title, text, items, current, onPick }: OptionsProps<V>) {
  return (
    <View style={{ paddingTop: 26 }}>
      <Head title={title} text={text} />
      {items.map(({ value, label, icon }) => {
        const on = value === current;
        return (
          <Tap key={value} shrink={1} onPress={() => onPick(value)} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} style={b.option}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              {icon ? icon(on ? colors.brand : '#d5d8de') : null}
              <T w={550} s={17} c={on ? colors.brand : colors.ink}>{label}</T>
            </View>
            {on ? <Icon name="check" color={colors.brand} /> : null}
          </Tap>
        );
      })}
    </View>
  );
}

const SLEEP = [0, 15, 30, 45, 60].map((value) => ({ value, label: value ? `${value} minutes` : 'Off' }));
export function SleepSheet() {
  const current = usePlayback((p) => p.sleepMinutes);
  const pick = (m: number) => {
    setSleep(m);
    closeSheet();
    toast(m ? `Stops in ${m} minutes` : 'Sleep timer off');
  };
  return <Options title="Sleep timer" text="Stop playing after" items={SLEEP} current={current} onPick={pick} />;
}

const SPEEDS = config.speeds.map((value) => ({ value, label: value === 1 ? '1x (normal)' : `${value}x` }));
export function SpeedSheet() {
  const current = usePlayback((p) => p.speed);
  const pick = (speed: number) => {
    setSpeed(speed);
    closeSheet();
    toast(`Speed ${speed}x`);
  };
  return <Options title="Speed" text="How fast the episode plays" items={SPEEDS} current={current} onPick={pick} />;
}

const REPEAT: { value: Repeat; label: string; icon: (color: string) => ReactNode; toast: string }[] = [
  { value: 'off', label: 'Repeat off', icon: (c) => <Icon name="repeatOff" color={c} />, toast: 'Repeat is off' },
  { value: 'track', label: 'Repeat track', icon: (c) => <Repeat1 size={22} color={c} />, toast: 'Repeating this episode' },
  { value: 'list', label: 'Repeat list', icon: (c) => <RepeatIcon size={22} color={c} />, toast: 'Repeating your episodes' },
];
export function RepeatSheet() {
  const current = usePlayback((p) => p.repeat);
  const pick = (value: Repeat) => {
    setRepeat(value);
    closeSheet();
    toast(REPEAT.find((x) => x.value === value)?.toast ?? '');
  };
  return <Options title="Repeat" text="What happens when an episode ends" items={REPEAT} current={current} onPick={pick} />;
}

export function EpisodesSheet() {
  const getSeries = useGetSeries();
  const now = usePlayback((p) => p.now);
  const owned = useData(useShallow((d) => ({ full: d.full, episodes: d.episodes })));
  if (!now) return null;
  const s = getSeries(now.id);
  const first = Math.max(1, now.n - 1);
  const window = Math.min(7, lastEpisode(s) - first + 1);
  // Paid, unowned series: stop the "up next" window at the free preview and
  // show the same unlock card the series page uses, instead of listing
  // locked episodes past it. A real series' unlock state is server-truth
  // (s.fullPrice already reflects it) - the local flag is sample-only, and
  // must not leak in from a previous account's test purchase on this phone.
  const locked = s.fullPrice && !(isRealSeries(s.id) ? false : owned.full[s.id]);
  const preview = locked ? previewCount(owned, s.id) : Infinity;
  const last = Math.min(first + window - 1, preview);
  const list = Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
  return (
    <View style={{ paddingTop: 26 }}>
      <Head title={s.name} text="Up next" />
      {list.map((n) => (
        <EpisodeRow key={n} s={s} n={n} right={isOpen(owned, s.id, n) ? null : undefined} onOpen={closeSheet} />
      ))}
      {locked ? <PaidCard s={s} next={last + 1} /> : null}
    </View>
  );
}

export function ClearSheet() {
  const bytes = useCacheSize((c) => c.bytes);
  const now = usePlayback((p) => p.now);
  const playing = now ? realEpisodes(now.id)?.[now.n - 1]?.id : undefined;
  const clear = () => {
    closeSheet();
    clearCache(playing).then(() => toast('Cache cleared'));
  };
  return (
    <View style={{ paddingTop: 26 }}>
      <Head title={`Clear ${formatSize(bytes)} of cache?`} text={`Episodes you unlocked stay yours and still play online.${playing ? ' The episode playing now is kept.' : ''}`} />
      <Btn label="Clear cache" onPress={clear} style={b.button} />
      <Btn label="Keep it" bg="#262a33" color={colors.ink} onPress={closeSheet} style={b.button} />
    </View>
  );
}

export function LinkSheet({ what }: { what: 'phone' | 'google' }) {
  const phone = what === 'phone';
  // Google: opens the real web sign-in flow (see google-link-start.js/
  // google-link.js) in the device's browser, then re-syncs to pick up the
  // result - same page the Telegram Mini App version opens via
  // Telegram.WebApp.openLink, since there's no such bridge out here.
  const linkGoogle = async () => {
    try {
      const res = await api('/api/google-link-start');
      closeSheet();
      await WebBrowser.openBrowserAsync(res.url);
      await useData.getState().syncCoins();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not start Google sign-in');
    }
  };
  // Phone: the real flow is Telegram's own requestContact(), which only
  // exists inside the Mini App's WebView bridge - nothing to call from here
  // yet, so this says so instead of pretending it worked.
  const sharePhone = () => {
    closeSheet();
    toast('Phone linking isn’t available in this app yet');
  };
  return (
    <View style={{ paddingTop: 26 }}>
      <Head
        title={phone ? 'Share your phone number?' : 'Connect Google?'}
        text={phone ? `Telegram will send your number to ${config.appName}.` : 'We only use it to bring back your coins and purchases.'}
      />
      <Btn label={phone ? 'Share number' : 'Continue with Google'} bg={colors.brand} color="#02151f" onPress={phone ? sharePhone : () => void linkGoogle()} style={b.button} />
      <Btn label="Not now" bg="#262a33" color={colors.ink} onPress={closeSheet} style={b.button} />
    </View>
  );
}

export function AboutSheet({ id }: { id: string }) {
  const s = useSeries(id);
  return (
    <View style={{ paddingTop: 26, paddingHorizontal: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Image source={getCover(s.id)} style={{ width: 58, height: 58, borderRadius: 13 }} />
        <View style={{ flex: 1 }}>
          <T w={700} s={22} lh={1.2}>{s.name}</T>
          <T s={14.5} lh={1.4} c={colors.mute} style={{ marginTop: 4 }}>{`${s.episodes} episodes`}</T>
        </View>
      </View>
      <T s={15.5} lh={1.45} c="#d3d6dc" style={{ marginTop: 16, marginBottom: 10 }}>{s.about}</T>
    </View>
  );
}

const b = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52, marginHorizontal: 22, borderTopWidth: 1, borderTopColor: colors.line },
  button: { marginHorizontal: 22, marginBottom: 10 },
});
