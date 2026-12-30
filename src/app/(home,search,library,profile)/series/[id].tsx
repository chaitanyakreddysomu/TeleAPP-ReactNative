import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { Play } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { EpisodeRow } from '@/components/EpisodeRow';
import { Icon, Solid } from '@/components/Icon';
import { Btn, Chip, Grid, Heart, HRow, Round, T, Tap } from '@/components/kit';
import { PaidCard } from '@/components/PaidCard';
import { config } from '@/config';
import { getArt, getCover, getTitle } from '@/data/images';
import { advanceEpisodeNumbers, episodeDate, episodeSeriesTitle, hasAdvanceEpisodes, useSeries, type Series } from '@/data/series';
import { isRealSeries, loadEpisodes, useAllSeries } from '@/lib/catalog';
import { goBack } from '@/lib/nav';
import { resumeSeries } from '@/lib/player';
import { openSheet, previewCount, toast, useData, useUi } from '@/lib/store';
import { alpha, colors, mix, useSpace } from '@/theme';

const TABS = ['Episodes', 'About', 'Similar'] as const;
type Tab = (typeof TABS)[number];
const HEAD = 452;
const PER_PAGE = 25;
// A membership mixes several series together, newest upload first - chunked
// by position like a normal series' pills, but labelled with the upload date
// range each chunk covers instead of a meaningless cross-series episode
// number (same chunk size as the web app's equivalent dropdown).
const MEMBERSHIP_PAGE = 100;
const TABS_HEIGHT = 46;

export default function SeriesPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useSeries(id); // drawn again once loadEpisodes below lands
  useEffect(() => {
    if (isRealSeries(id)) void loadEpisodes(id).catch(() => toast('Could not load the episodes. Check your connection.'));
  }, [id]);
  const { top, scrollBottom, barHeight } = useSpace();
  const { height } = useWindowDimensions();
  const still = useReducedMotion();
  const resume = useData((d) => d.progress.find((x) => x.id === s.id)?.n);
  const fresh = useUi((u) => u.fresh === s.id);

  const [tab, setTab] = useState<Tab>('Episodes');
  /** Scroll position where the tab line reaches the fixed bar. */
  const [line, setLine] = useState(0);
  const [bar, setBar] = useState(false);
  const [stuck, setStuck] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const y = useRef(0);

  // After a full unlock, show the list from its first line.
  useEffect(() => {
    if (!fresh || !line) return;
    const a = setTimeout(() => {
      setTab('Episodes');
      scroll.current?.scrollTo({ y: line, animated: !still });
    }, 60);
    const b = setTimeout(() => useUi.setState({ fresh: null }), 2500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [fresh, line, still]);

  const pickTab = (t: Tab) => {
    setTab(t);
    if (y.current > line) scroll.current?.scrollTo({ y: line, animated: false });
  };
  const share = () => {
    const referralLink = useData.getState().referralLink ?? config.referLink;
    return Share.share({ message: `${s.name} on ${config.appName}\n${referralLink}` }).catch(() => toast('Sharing is not available here'));
  };
  const favourite = () => toast(useData.getState().toggleSaved(s.id) ? 'Added to Favourites' : 'Removed from Favourites');

  const tint = mix(s.accent, colors.bg, 14);
  const edge = mix(s.accent, colors.bg, 22);
  const solid = mix(s.accent, colors.bg, 13);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          y.current = e.nativeEvent.contentOffset.y;
          setBar(y.current > Math.min(330, line));
          setStuck(line > 0 && y.current >= line - 1);
        }}
        contentContainerStyle={{ paddingBottom: scrollBottom }}
      >
        <View style={{ height: HEAD }}>
          <LinearGradient colors={[edge, tint]} style={StyleSheet.absoluteFill} />
          <View style={p.art}>
            <Image source={getArt(s.id)} style={{ flex: 1 }} contentFit="cover" contentPosition="top" />
            <LinearGradient colors={[edge, alpha(edge, 0)]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 70 }} />
          </View>
          <LinearGradient colors={[alpha(tint, 0), tint, tint]} locations={[0, 0.78, 1]} style={p.fade} />
          <View style={p.name}>
            {/* A real series has no hand-drawn title-logo graphic like the sample series do - its name in text instead. */}
            {getTitle(s.id) ? (
              <Image source={getTitle(s.id)} style={{ width: 300, height: 104 }} contentFit="contain" contentPosition="bottom" accessibilityLabel={s.telugu} />
            ) : (
              <T w={800} s={30} lh={1.15} style={{ textAlign: 'center' }}>{s.name}</T>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 }}>
              <T w={500} c="#ffffffc9">{`${s.name}${s.genre ? ` · ${s.genre}` : ''}${s.isPaid || s.fullPrice ? ' ·' : ''}`}</T>
              {s.isPaid || s.fullPrice ? (
                <>
                  <Solid name="crown" size={15} color={colors.coin} />
                  <T w={650} c={colors.coin}>Premium</T>
                </>
              ) : null}
            </View>
            {s.note ? <T w={600} s={13} c={colors.coin} style={{ marginTop: 6, textAlign: 'center' }}>{s.note}</T> : null}
          </View>
        </View>

        <View>
          <LinearGradient colors={[tint, colors.bg]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 420 }} />
          <View onLayout={(e) => setLine(Math.round(HEAD + e.nativeEvent.layout.height - barHeight))} style={{ paddingBottom: 24 }}>
            <View style={p.stats}>
              <Stat value={s.plays} label="Plays" />
              <Stat value={String(s.episodes)} label="Episodes" />
              <Stat value={s.completed ? 'Complete' : 'Daily'} label={s.completed ? 'All out now' : 'New episodes'} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20 }}>
              <Btn
                label={resume ? `Resume Ep ${resume}` : 'Play Ep 1'}
                bg={s.accent}
                icon={<Play size={14} color={colors.dark} fill={colors.dark} />}
                onPress={() => resumeSeries(s.id)}
                size={13}
                // 25% smaller than the default Btn (height 50 -> 38, etc.) - this
                // button specifically, not every Btn in the app.
                style={{ flex: 1, height: 38, borderRadius: 21, paddingHorizontal: 20, gap: 6 }}
              />
              <Round label="Favourite" onPress={favourite}>
                <Heart id={s.id} />
              </Round>
            </View>
            {s.about ? (
              <View style={{ paddingHorizontal: 20, paddingTop: 18 }}>
                <T s={15.5} lh={1.45} c="#d3d6dc" numberOfLines={2}>{s.about}</T>
                <Tap onPress={() => openSheet({ type: 'about', id: s.id })} hitSlop={6} style={{ alignSelf: 'flex-start', marginTop: 2 }}>
                  <T w={600} s={14.5} c={colors.mute}>…more</T>
                </Tap>
              </View>
            ) : null}
          </View>
          <TabLine tab={tab} accent={s.accent} onPick={pickTab} />
          <View style={{ minHeight: height - barHeight - TABS_HEIGHT - scrollBottom + 2, paddingTop: 16 }}>
            {tab === 'Episodes' ? <Episodes s={s} fresh={fresh} /> : tab === 'About' ? <About s={s} /> : <Similar s={s} />}
          </View>
        </View>
      </ScrollView>

      {/* Fixed bar: picture and name slide in while scrolling, then the tab line sticks below it. */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'box-none' }}>
        <Animated.View
          style={[p.bar, { height: barHeight, paddingTop: top + 6, backgroundColor: bar ? solid : alpha(solid, 0), transitionProperty: 'backgroundColor', transitionDuration: 250 }]}
        >
          <Round icon="back" size={42} bg="#0000006b" label="Back" onPress={goBack} />
          <Animated.View
            style={[p.barName, { opacity: bar ? 1 : 0, transform: [{ translateY: bar ? 0 : 14 }], transitionProperty: ['opacity', 'transform'], transitionDuration: 280 }]}
            accessibilityElementsHidden={!bar}
            importantForAccessibility={bar ? 'auto' : 'no-hide-descendants'}
          >
            <Image source={getCover(s.id)} style={{ width: 42, height: 42, borderRadius: 10 }} />
            <View style={{ flex: 1 }}>
              <T w={700} s={17} lh={1.2} one>{s.name}</T>
              <T s={13.5} lh={1.25} one c="#ffffffb0">{`${s.episodes} episodes`}</T>
            </View>
          </Animated.View>
          <Round icon="share" size={42} bg="#0000006b" label="Share" onPress={share} />
        </Animated.View>
        {stuck ? <TabLine tab={tab} accent={s.accent} onPick={pickTab} bg={solid} /> : null}
      </View>
    </View>
  );
}

function TabLine({ tab, accent, onPick, bg }: { tab: Tab; accent: string; onPick: (t: Tab) => void; bg?: string }) {
  return (
    <View style={[p.tabs, bg ? { backgroundColor: bg } : null]} accessibilityRole="tablist">
      {TABS.map((t) => (
        <Tap
          key={t}
          shrink={1}
          onPress={() => onPick(t)}
          accessibilityRole="tab"
          accessibilityState={{ selected: t === tab }}
          style={[p.tab, { borderBottomColor: t === tab ? accent : 'transparent' }]}
        >
          <T w={600} s={17} c={t === tab ? '#fff' : colors.mute}>{t}</T>
        </Tap>
      ))}
    </View>
  );
}

const Stat = ({ value, label }: { value: string; label: string }) => (
  <View style={{ flex: 1, alignItems: 'center' }}>
    <T w={700} s={20} lh={1.2}>{value}</T>
    <T s={13.5} lh={1.45} c="#ffffffa8">{label}</T>
  </View>
);

function Episodes({ s, fresh }: { s: Series; fresh: boolean }) {
  // A real series' unlock state is server-truth (s.fullPrice already reflects it,
  // cleared the moment it's bought - see markBought) - the local flag below is
  // only for the bundled sample series, and must not leak in across accounts
  // (e.g. a previous login's test purchase on the same phone).
  const full = useData((d) => (isRealSeries(s.id) ? false : !!d.full[s.id]));
  const rawPreview = useData((d) => previewCount(d, s.id));
  const [page, setPage] = useState<number | 'advance'>(0);
  // Paid, not-yet-unlocked series: page chips past the first stay visible (so
  // the series' shape is still obvious) but can't be tapped, since there's
  // nothing to page through until it's bought - the first page (the free
  // preview) and advance episodes are still browsable while locked, though.
  const locked = !!s.fullPrice && !full;
  const hasAdvance = hasAdvanceEpisodes(s);
  const advance = page === 'advance';
  const pageNum = typeof page === 'number' ? page : 0;
  // A membership mixes several series together, newest upload first - no
  // per-series episode numbering makes sense across them, so its pills are
  // chunked by position and labelled with dates instead of episode numbers.
  const membership = s.kind === 'membership';
  // A membership has 0 free preview (matches the server's freePreviewCount) -
  // previewCount() doesn't know that, so a locked membership would otherwise
  // render config.paidPreviewEpisodes placeholder rows the server never sent,
  // falling back to dummy sample titles/durations with no real date.
  const preview = membership ? 0 : rawPreview;
  const first = locked ? 1 : membership ? pageNum * MEMBERSHIP_PAGE + 1 : pageNum * PER_PAGE + 1;
  const last = locked
    ? preview
    : membership
    ? Math.min(s.episodes, first + MEMBERSHIP_PAGE - 1)
    : Math.min(s.episodes, first + PER_PAGE - 1);
  const numbers = advance ? advanceEpisodeNumbers(s) : range(first, last);
  const membershipPages = Math.ceil(s.episodes / MEMBERSHIP_PAGE);
  const membershipPageLabel = (i: number) => {
    const start = i * MEMBERSHIP_PAGE + 1;
    const end = Math.min(s.episodes, (i + 1) * MEMBERSHIP_PAGE);
    const a = episodeDate(s, start);
    const b = episodeDate(s, end);
    const dateLabel = a === b ? a : `${a} - ${b}`;
    return `${start}-${end} · ${dateLabel}`;
  };

  return (
    <>
      {!locked && s.fullPrice ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginBottom: 14 }}>
          <Icon name="check" color={s.accent} />
          <T w={600} s={15.5} c={s.accent}>Full series unlocked</T>
        </View>
      ) : null}
      {membership
        ? !locked && (membershipPages > 1 || hasAdvance) && (
            <HRow gap={8} style={{ marginBottom: 8 }}>
              {hasAdvance ? <Chip label="Advance episodes" icon="clock" on={advance} onPress={() => setPage('advance')} /> : null}
              {range(0, membershipPages - 1).map((i) => (
                <Chip key={i} label={membershipPageLabel(i)} on={!advance && i === pageNum} onPress={() => setPage(i)} />
              ))}
            </HRow>
          )
        : (
          <HRow gap={8} style={{ marginBottom: 8 }}>
            {hasAdvance ? <Chip label="Advance episodes" icon="clock" on={advance} onPress={() => setPage('advance')} /> : null}
            {range(0, Math.ceil(s.episodes / PER_PAGE) - 1).map((i) => (
              <Chip key={i} label={`${i * PER_PAGE + 1}–${Math.min(s.episodes, (i + 1) * PER_PAGE)}`} on={!advance && i === page} onPress={() => setPage(i)} disabled={locked && i !== 0} />
            ))}
          </HRow>
        )}
      {advance ? <T c={colors.mute} style={{ marginHorizontal: 20, marginVertical: 6 }}>Listen before everyone else. One comes out each day.</T> : null}
      {numbers.map((n, i) => (
        <EpisodeRow
          key={n}
          s={s}
          n={n}
          rise={fresh ? i : undefined}
          sub={membership ? `${episodeSeriesTitle(s, n) || 'Unknown series'} • ${episodeDate(s, n)}` : undefined}
        />
      ))}
      {locked ? <PaidCard s={s} next={preview + 1} /> : null}
    </>
  );
}

function About({ s }: { s: Series }) {
  const rows = [
    ['Language', 'Telugu'],
    ...(s.genre ? [['Genre', s.genre]] : []),
    ['Free episodes', `1 to ${config.freeEpisodes}`],
  ];
  if (hasAdvanceEpisodes(s)) rows.push(['Advance episode', `${config.advancePrice} coins`]);
  if (s.fullPrice) rows.push(['Full series', `${s.fullPrice} coins`]);
  return (
    <View style={{ paddingHorizontal: 20 }}>
      {rows.map(([label, value], i) => (
        <View key={label} style={[p.about, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
          <T s={16} lh={1.45} c="#d3d6dc">{label}</T>
          <T w={650} s={16} lh={1.45} c="#fff">{value}</T>
        </View>
      ))}
    </View>
  );
}

const SIMILAR_COUNT = 6;
const byViewsDesc = (a: Series, b: Series) => (b.views ?? 0) - (a.views ?? 0);

// Always fills up to SIMILAR_COUNT: same-genre series first (by views), then
// tops up any remaining slots with the highest-viewed series overall - so a
// genre with fewer than SIMILAR_COUNT series, or no genre at all, still ends
// up with a full row instead of a short one.
function Similar({ s }: { s: Series }) {
  const all = useAllSeries().filter((x) => x.id !== s.id);
  const sameGenre = (s.genre ? all.filter((x) => x.genre === s.genre) : []).sort(byViewsDesc);
  const sameGenreIds = new Set(sameGenre.map((x) => x.id));
  const rest = all.filter((x) => !sameGenreIds.has(x.id)).sort(byViewsDesc);
  const items = [...sameGenre, ...rest].slice(0, SIMILAR_COUNT);
  return <Grid items={items} />;
}

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

const p = StyleSheet.create({
  art: { position: 'absolute', left: 0, right: 0, top: 24, bottom: 50 },
  fade: { position: 'absolute', left: 0, right: 0, top: HEAD * 0.4, bottom: 0 },
  name: { position: 'absolute', left: 20, right: 20, bottom: 0, alignItems: 'center' },
  stats: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 18, marginBottom: 20 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12, pointerEvents: 'box-none' },
  barName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, pointerEvents: 'none' },
  tabs: { height: TABS_HEIGHT, flexDirection: 'row', gap: 24, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { height: TABS_HEIGHT, justifyContent: 'center', borderBottomWidth: 2.5 },
  about: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13 },
});
