import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Sparkles } from 'lucide-react-native';

import { HeaderLogo } from '@/components/HeaderLogo';
import { Hero } from '@/components/Hero';
import { Icon, Solid } from '@/components/Icon';
import { Card, HRow, Section, T, Tap } from '@/components/kit';
import { config } from '@/config';
import { getCover, ranks } from '@/data/images';
import { episodeSeconds, getLists, useGetSeries, type ListKey, type Series } from '@/data/series';
import { useAllSeries, useCatalog } from '@/lib/catalog';
import { openCoins, openLibrary, openList, openSeries } from '@/lib/nav';
import { openEpisode } from '@/lib/player';
import { useData, useFavourites, waitingTotal } from '@/lib/store';
import { colors, useSpace } from '@/theme';

export default function Home() {
  const { top, scrollBottom } = useSpace();
  const focused = useIsFocused();
  const [atTop, setAtTop] = useState(true);
  const all = useAllSeries();
  const loading = useCatalog((c) => c.loadingPlaylists);
  const checked = useCatalog((c) => c.episodesChecked);
  // getLists sorts/filters the whole catalog (including an O(series x
  // episodes) scan for "advance episodes") - recomputing it on every render
  // (e.g. the scroll handler's setAtTop, throttled but still up to ~10/sec)
  // instead of only when the catalog actually changes was a real stutter
  // source while scrolling Home.
  const lists = useMemo(() => getLists(all), [all]);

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
      <FavouritesRow />
      {/* Says Loading… until every series' episodes are in: their dates decide the order, so covers would jump around while loading. */}
      {checked ? <SeriesRow list="arrivals" lists={lists} /> : <SeriesRow list="arrivals" lists={NO_ARRIVALS} empty="Loading…" />}
      <SeriesRow list="done" lists={lists} />
      <MembershipRow all={all} />
      <TopRankedRow lists={lists} />
      <SeriesRow list="new" lists={lists} />
      <SeriesRow list="advance" lists={lists} empty={checked ? 'No advance episodes right now.' : 'Loading…'} />
      <SeriesRow list="paid" lists={lists} />
      <SeriesRow list="all" lists={lists} empty={loading ? 'Loading…' : 'No series yet - check back soon.'} />
    </ScrollView>
  );
}

// Home used to mount every series' cover in every row up front - with a big
// catalog that's a lot of images rendered (and decoded) at once for rows the
// user may never scroll to. Capped at 10 per row plus a "Show more" tile
// into the same full list "See all" already opens, like Spotify/Netflix do.
const ROW_LIMIT = 10;
const NO_ARRIVALS = getLists([]);

const SeriesRow = memo(function SeriesRow({ list, lists, empty }: { list: ListKey; lists: ReturnType<typeof getLists>; empty?: string }) {
  return <CoverRow {...lists[list]} empty={empty} onMore={() => openList(list)} />;
});

/** Only there when the user has a favourite. "See all" opens the Favourites tab of Library. */
const FavouritesRow = memo(function FavouritesRow() {
  return <CoverRow title="Favourites" items={useFavourites()} onMore={() => openLibrary('Favourites')} />;
});

/** One row of covers. Without any series it shows the `empty` text, or nothing at all. */
function CoverRow({ title, items, empty, onMore }: { title: string; items: Series[]; empty?: string; onMore: () => void }) {
  if (!items.length && !empty) return null;
  const visible = items.slice(0, ROW_LIMIT);
  return (
    <Section title={title} onMore={onMore}>
      {items.length ? (
        <HRow>
          {visible.map((s) => (
            <Card key={s.id} s={s} />
          ))}
          {items.length > ROW_LIMIT ? <ShowMoreCard onPress={onMore} /> : null}
        </HRow>
      ) : (
        <T c={colors.mute} style={{ paddingHorizontal: 20 }}>{empty}</T>
      )}
    </Section>
  );
}

function ShowMoreCard({ onPress, width = 148 }: { onPress: () => void; width?: number }) {
  return (
    <Tap onPress={onPress} accessibilityLabel="Show more" style={{ width }}>
      <View style={[h.showMore, { width, height: width }]}>
        <Icon name="next" size={22} color={colors.mute} />
      </View>
      <T w={600} s={16} lh={1.2} one style={{ marginTop: 10 }}>Show more</T>
    </Tap>
  );
}

/** The "Most played this week" ranked row - pulled out of Home's own render so it, like the
 * other rows below, bails via memo() on Home's atTop-driven re-renders while scrolling. */
const TopRankedRow = memo(function TopRankedRow({ lists }: { lists: ReturnType<typeof getLists> }) {
  return (
    <Section title={lists.top.title} onMore={() => openList('top')}>
      <HRow>
        {lists.top.items.map((s, i) => (
          <Tap key={s.id} onPress={() => openSeries(s.id)} accessibilityLabel={`${i + 1}. ${s.name}`} style={{ width: 196, height: 138, paddingLeft: 58 }}>
            <Image source={ranks[i]} style={h.rank} />
            <Image source={getCover(s.id)} style={{ width: 138, height: 138, borderRadius: 14 }} />
          </Tap>
        ))}
      </HRow>
    </Section>
  );
});

const Header = memo(function Header({ top }: { top: number }) {
  const coins = useData((d) => d.coins);
  const waiting = useData((d) => waitingTotal(d.waiting));
  const name = useData((d) => d.profileName) ?? config.user.name;
  return (
    <View style={[h.header, { top: top + 8 }]}>
      <HeaderLogo />
      <View style={{ flex: 1 }}>
        <T w={700} s={17} lh={1.18} one>{config.appName}</T>
        <T s={13} lh={1.25} one c="#ffffffc4">{`Hi, ${name}`}</T>
      </View>
      <Tap onPress={openCoins} style={h.coins} accessibilityLabel={`${coins} coins`}>
        <Solid name="coin" size={20} color={colors.coin} />
        <T w={650} s={16}>{coins}</T>
        {waiting ? <T w={650} s={14} c={colors.coin}>{`+${waiting}`}</T> : null}
      </Tap>
    </View>
  );
});

const ContinueListening = memo(function ContinueListening() {
  const getSeries = useGetSeries();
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
});

/** Like Continue Listening, but one full-width card per row - a membership
 * mixes several series together for the month, not just one series' progress. */
const MembershipRow = memo(function MembershipRow({ all }: { all: ReturnType<typeof useAllSeries> }) {
  const memberships = all.filter((s) => s.kind === 'membership').slice(0, 2);
  if (!memberships.length) return null;
  return (
    <View style={{ marginTop: 32 }}>
      <View style={{ paddingHorizontal: 20, marginBottom: 14 }}>
        <T w={650} s={21} lh={1.1}>Memberships</T>
      </View>
      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        {memberships.map((s) => (
          <Tap key={s.id} onPress={() => openSeries(s.id)} style={h.membership} accessibilityLabel={`${s.name}, ${s.episodes} episodes this month`}>
            <View style={h.membershipIcon}>
              <Sparkles size={22} color={colors.coin} />
            </View>
            <View style={{ flex: 1 }}>
              <T w={600} s={16} lh={1.2} one>{s.name}</T>
              <T s={13.5} lh={1.4} c={colors.mute}>
                {`${s.episodes} episode${s.episodes === 1 ? '' : 's'} this month${s.fullPrice ? ` · ${s.fullPrice} coins` : ''}`}
              </T>
            </View>
          </Tap>
        ))}
      </View>
    </View>
  );
});

const h = StyleSheet.create({
  header: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingLeft: 10, paddingRight: 13, borderRadius: 20, backgroundColor: '#0000006b' },
  rank: { position: 'absolute', left: -5, bottom: -34, width: 130, height: 172 },
  resume: { width: 288, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: colors.surface },
  track: { height: 3, borderRadius: 2, backgroundColor: '#ffffff24', marginTop: 6, overflow: 'hidden' },
  membership: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: colors.surface },
  membershipIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3c34e21' },
  showMore: { borderRadius: 14, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
});
