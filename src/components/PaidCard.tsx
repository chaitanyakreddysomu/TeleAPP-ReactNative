import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { getArt } from '@/data/images';
import { oneByOnePrice, type Series } from '@/data/series';
import { openSheet } from '@/lib/store';
import { alpha, colors, mix } from '@/theme';

import { EpisodeRow } from './EpisodeRow';
import { Solid } from './Icon';
import { Btn, T } from './kit';

/** Shown under the first episodes of a paid series. */
export function PaidCard({ s, next }: { s: Series; next: number }) {
  const bg = mix(s.accent, '#101116', 20);
  const unlock = () => openSheet({ type: 'unlock', want: { id: s.id, n: next, full: true } });
  return (
    <>
      {next <= s.episodes ? (
        <View style={{ height: 64, overflow: 'hidden', opacity: 0.5, pointerEvents: 'none' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <EpisodeRow s={s} n={next} />
          <LinearGradient colors={[alpha(colors.bg, 0), colors.bg]} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
      <View style={[c.card, { backgroundColor: bg }]}>
        <View style={c.picture}>
          <Image source={getArt(s.id)} style={{ flex: 1 }} contentFit="cover" contentPosition={{ top: '12%', left: '50%' }} />
          <LinearGradient colors={[alpha(bg, 0), bg]} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
        </View>
        <T w={750} s={27} lh={1.1} style={{ textAlign: 'center' }}>{`Unlock all ${s.episodes} episodes`}</T>
        <T s={16} c="#ffffffc4" style={{ textAlign: 'center', marginTop: 5 }}>Pay once and keep the whole series</T>
        <View style={c.price}>
          <Solid name="coin" size={30} color={colors.coin} />
          <T w={800} s={38} lh={1} style={{ letterSpacing: -0.8 }}>{s.fullPrice}</T>
          <T w={550} s={17} c="#ffffff8f" style={{ textDecorationLine: 'line-through' }} accessibilityLabel={`instead of ${oneByOnePrice(s)} coins`}>
            {oneByOnePrice(s).toLocaleString('en-IN')}
          </T>
        </View>
        <Btn label="Unlock full series" bg={s.accent} onPress={unlock} style={{ alignSelf: 'stretch' }} />
      </View>
    </>
  );
}

const c = StyleSheet.create({
  card: { marginTop: -22, marginHorizontal: 20, borderRadius: 28, overflow: 'hidden', paddingTop: 176, paddingHorizontal: 22, paddingBottom: 14, alignItems: 'center' },
  picture: { position: 'absolute', left: 0, right: 0, top: 0, height: 250, pointerEvents: 'none' },
  price: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 16 },
});
