import { useLocalSearchParams } from 'expo-router';

import { BackButton, Grid, H1, Page, T } from '@/components/kit';
import { getLists, type ListKey } from '@/data/series';
import { useAllSeries } from '@/lib/catalog';
import { colors } from '@/theme';

export default function SeeAll() {
  const { key } = useLocalSearchParams<{ key: ListKey }>();
  const all = useAllSeries();
  const lists = getLists(all);
  const list = lists[key] ?? lists.all;
  return (
    <Page>
      <BackButton />
      <H1>{list.title}</H1>
      {list.items.length === 0 ? <T c={colors.mute} style={{ paddingHorizontal: 20 }}>No series here yet.</T> : <Grid items={list.items} />}
    </Page>
  );
}
