import { EpisodeRow } from '@/components/EpisodeRow';
import { Icon } from '@/components/Icon';
import { BackButton, Btn, Empty, H1, Page, Tap } from '@/components/kit';
import { episodeSeconds, episodeTitle, useGetSeries } from '@/data/series';
import { goHome } from '@/lib/nav';
import { openSheet, splitKey, toast, useData } from '@/lib/store';
import { colors } from '@/theme';

export default function Downloads() {
  const getSeries = useGetSeries();
  const downloads = useData((d) => d.downloads);
  const remove = (id: string, n: number) => {
    useData.getState().toggleDownload(id, n);
    toast('Download removed');
  };
  return (
    <Page>
      <BackButton />
      <H1>Downloads</H1>
      {downloads.map((key) => {
        const { id, n } = splitKey(key);
        const s = getSeries(id);
        return (
          <EpisodeRow
            key={key}
            s={s}
            n={n}
            note={`${episodeTitle(s, n)} · ${Math.floor(episodeSeconds(s, n) / 60)} MB`}
            right={
              <Tap accessibilityLabel="Delete download" style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => remove(id, n)}>
                <Icon name="trash" color={colors.mute} />
              </Tap>
            }
          />
        );
      })}
      {downloads.length ? (
        <Btn
          label="Clear downloaded episodes"
          bg="#262a33"
          color={colors.ink}
          icon={<Icon name="trash" size={19} />}
          onPress={() => openSheet({ type: 'clear' })}
          style={{ marginHorizontal: 20, marginTop: 16 }}
        />
      ) : (
        <Empty title="No downloads yet" text="Tap the arrow next to any episode to keep it on your phone.">
          <Btn label="Find a series" onPress={goHome} />
        </Empty>
      )}
    </Page>
  );
}
