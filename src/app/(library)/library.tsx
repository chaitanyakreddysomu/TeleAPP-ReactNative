import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { EpisodeRow } from '@/components/EpisodeRow';
import { Icon } from '@/components/Icon';
import { Empty, Grid, Page, Round, T, Tap } from '@/components/kit';
import { SlidePill } from '@/components/SlidePill';
import { getCover } from '@/data/images';
import { episodeTitle, useGetSeries } from '@/data/series';
import { realEpisodes, useAllSeries } from '@/lib/catalog';
import { openDownloads, openSeries } from '@/lib/nav';
import { splitKey, useData, useUi, type LibraryTab } from '@/lib/store';
import { colors } from '@/theme';

const TABS: LibraryTab[] = ['Purchased', 'Favourites', 'History'];

export default function Library() {
  const tab = useUi((u) => u.libraryTab);
  const downloads = useData((d) => d.downloads.length);
  return (
    <Page>
      <View style={l.head}>
        <T w={700} s={32} lh={1.1} accessibilityRole="header">Library</T>
        <View>
          <Round icon="download" size={42} label="Downloads" onPress={openDownloads} />
          {downloads ? (
            <View style={l.badge}>
              <T w={700} s={12} lh={1.2} c="#02151f">{downloads}</T>
            </View>
          ) : null}
        </View>
      </View>
      <View style={l.tabs} accessibilityRole="tablist">
        <SlidePill index={TABS.indexOf(tab)} count={TABS.length} color="#3b3e45" inset={4} />
        {TABS.map((t) => (
          <Tap
            key={t}
            shrink={1}
            accessibilityRole="tab"
            accessibilityState={{ selected: t === tab }}
            onPress={() => useUi.setState({ libraryTab: t })}
            style={l.tab}
          >
            <T w={600} s={15.5} c={t === tab ? '#fff' : colors.mute}>{t}</T>
          </Tap>
        ))}
      </View>
      {tab === 'Purchased' ? <Purchased /> : tab === 'Favourites' ? <Favourites /> : <History />}
    </Page>
  );
}

function Purchased() {
  const full = useData((d) => d.full);
  const episodes = useData((d) => d.episodes);
  const all = useAllSeries();
  const getSeries = useGetSeries();
  const single: Record<string, number> = {};
  for (const k of Object.keys(episodes)) {
    const { id } = splitKey(k);
    if (!full[id]) single[id] = (single[id] ?? 0) + 1;
  }
  // Real series never touch the local full/episodes maps above (the backend
  // is the source of truth for those - see buy() in lib/store.ts), so their
  // purchases have to be read from each series' own loaded episode list instead.
  const realRows: { id: string; note: string }[] = [];
  for (const s of all) {
    if (s.isPaid && !s.fullPrice) {
      realRows.push({ id: s.id, note: `Full series · ${s.episodes} episodes` });
      continue;
    }
    const n = realEpisodes(s.id)?.filter((e) => e.is_paid && !e.locked).length ?? 0;
    if (n) realRows.push({ id: s.id, note: `${n} ${n === 1 ? 'episode' : 'episodes'} unlocked` });
  }
  const rows = [
    ...realRows,
    ...Object.keys(full).reverse().map((id) => ({ id, note: `Full series · ${getSeries(id).episodes} episodes` })),
    ...Object.entries(single).map(([id, n]) => ({ id, note: `${n} ${n === 1 ? 'episode' : 'episodes'} unlocked` })),
  ];
  if (!rows.length) return <Empty title="Nothing purchased yet" text="Series and episodes you unlock with coins appear here." />;
  return rows.map(({ id, note }) => (
    <Tap key={id} shrink={0.98} onPress={() => openSeries(id)} accessibilityLabel={`${getSeries(id).name}, ${note}`} style={l.row}>
      <Image source={getCover(id)} style={{ width: 66, height: 66, borderRadius: 13 }} />
      <View style={{ flex: 1 }}>
        <T w={600} s={17} lh={1.25} one>{getSeries(id).name}</T>
        <T s={14} lh={1.4} one c={colors.mute}>{note}</T>
      </View>
      <Icon name="next" color={colors.mute} />
    </Tap>
  ));
}

function Favourites() {
  const getSeries = useGetSeries();
  const saved = useData((d) => d.saved);
  if (!saved.length) return <Empty title="No favourites yet" text="Tap the heart on a series to keep it here." />;
  return <Grid items={saved.map(getSeries)} />;
}

function History() {
  const getSeries = useGetSeries();
  const progress = useData((d) => d.progress);
  return progress.map(({ id, n, p }) => (
    <EpisodeRow key={id} s={getSeries(id)} n={n} right={null} note={`${episodeTitle(getSeries(id), n)} · ${Math.round(p * 100)}% played`} />
  ));
}

const l = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 18 },
  badge: { position: 'absolute', right: -4, top: -3, minWidth: 19, height: 19, paddingHorizontal: 4, borderRadius: 10, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  tabs: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 18, padding: 4, borderRadius: 25, backgroundColor: colors.surface },
  tab: { flex: 1, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 9, paddingHorizontal: 20 },
});
