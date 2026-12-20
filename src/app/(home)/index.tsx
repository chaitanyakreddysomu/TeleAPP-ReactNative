import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { HeaderLogo } from '@/components/HeaderLogo';
import { Hero } from '@/components/Hero';
import { Solid } from '@/components/Icon';
import { Card, HRow, Section, T, Tap } from '@/components/kit';
import { config } from '@/config';
import { getCover, ranks } from '@/data/images';
import { episodeSeconds, getAllSeries, getLists, getSeries } from '@/data/series';
import { loadEpisodes, useCatalog } from '@/lib/catalog';
import { openCoins, openLibrary, openList, openSeries } from '@/lib/nav';
import { openEpisode } from '@/lib/player';
import { useData, waitingTotal } from '@/lib/store';
import { colors, useSpace } from '@/theme';

export default function Home() {
  const { top, scrollBottom } = useSpace();
  const focused = useIsFocused();
  const [atTop, setAtTop] = useState(true);
  const version = useCatalog((c) => c.version); // re-render once real series load
  const LISTS = getLists();
  // The "Advance episodes" row needs each series' own episode list (that's
  // the only place the advance flag lives) - load them all once the real
  // series list lands, instead of only ever loading one on its own page visit.
  useEffect(() => {
    getAllSeries().forEach((s) => void loadEpisodes(s.id).catch(() => {}));
  }, [version]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: scrollBottom }}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={100}
      onScroll={(e) => setAtTop(e.nativeEvent.contentOffset.y < 200)}
    >
      <Hero active={focused && atTop} />
      <Header top={top} />
      <ContinueListening />
      <Section title={LISTS.top.title} onMore={() => openList('top')}>
        <HRow>
          {LISTS.top.items.map((s, i) => (
            <Tap key={s.id} onPress={() => openSeries(s.id)} accessibilityLabel={`${i + 1}. ${s.name}`} style={{ width: 196, height: 138, paddingLeft: 58 }}>
              <Image source={ranks[i]} style={h.rank} />
              <Image source={getCover(s.id)} style={{ width: 138, height: 138, borderRadius: 14 }} />
            </Tap>
          ))}
        </HRow>
      </Section>
      {(['new', 'advance', 'paid', 'done'] as const).map((key) => (
        <Section key={key} title={LISTS[key].title} onMore={() => openList(key)}>
          <HRow>
            {LISTS[key].items.map((s) => (
              <Card key={s.id} s={s} />
            ))}
          </HRow>
        </Section>
      ))}
      <Section title={LISTS.all.title} onMore={() => openList('all')}>
        {getAllSeries().length === 0 ? (
          <T c={colors.mute} style={{ paddingHorizontal: 20 }}>No series yet - check back soon.</T>
        ) : (
          <HRow>
            {getAllSeries().map((s) => (
              <Card key={s.id} s={s} />
            ))}
          </HRow>
        )}
      </Section>
    </ScrollView>
  );
}

function Header({ top }: { top: number }) {
  const coins = useData((d) => d.coins);
  const waiting = useData((d) => waitingTotal(d.waiting));
  return (
    <View style={[h.header, { top: top + 8 }]}>
      <HeaderLogo />
      <View style={{ flex: 1 }}>
        <T w={700} s={17} lh={1.18} one>{config.appName}</T>
        <T s={13} lh={1.25} one c="#ffffffc4">{`Hi, ${config.user.name}`}</T>
      </View>
      <Tap onPress={openCoins} style={h.coins} accessibilityLabel={`${coins} coins`}>
        <Solid name="coin" size={20} color={colors.coin} />
        <T w={650} s={16}>{coins}</T>
        {waiting ? <T w={650} s={14} c={colors.coin}>{`+${waiting}`}</T> : null}
      </Tap>
    </View>
  );
}

function ContinueListening() {
  const progress = useData((d) => d.progress);
  if (!progress.length) return null;
  return (
    <Section title="Continue listening" onMore={() => openLibrary('History')}>
      <HRow>
        {progress.map(({ id, n, p }) => {
          const s = getSeries(id);
          return (
            <Tap key={id} onPress={() => openEpisode(id, n)} style={h.resume} accessibilityLabel={`Continue ${s.name}, episode ${n}`}>
              <Image source={getCover(id)} style={{ width: 62, height: 62, borderRadius: 10 }} />
              <View style={{ flex: 1 }}>
                <T w={600} s={16} lh={1.2} one>{s.name}</T>
                <T s={13.5} lh={1.45} c={colors.mute}>{`Ep ${n} · ${Math.ceil((episodeSeconds(s, n) * (1 - p)) / 60)} min left`}</T>
                <View style={h.track}>
                  <View style={{ height: 3, borderRadius: 2, width: `${p * 100}%`, backgroundColor: s.accent }} />
                </View>
              </View>
            </Tap>
          );
        })}
      </HRow>
    </Section>
  );
}

const h = StyleSheet.create({
  header: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingLeft: 10, paddingRight: 13, borderRadius: 20, backgroundColor: '#0000006b' },
  rank: { position: 'absolute', left: -5, bottom: -34, width: 130, height: 172 },
  resume: { width: 288, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: colors.surface },
  track: { height: 3, borderRadius: 2, backgroundColor: '#ffffff24', marginTop: 6, overflow: 'hidden' },
});
