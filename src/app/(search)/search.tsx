import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native';

import { Icon } from '@/components/Icon';
import { Chip, Empty, Grid, H1, HRow, Page, T, Tap } from '@/components/kit';
import { covers } from '@/data/images';
import { getAllSeries } from '@/data/series';
import { useCatalog } from '@/lib/catalog';
import { colors, noOutline } from '@/theme';

const GENRE_TILES = [
  { genre: 'Fantasy', cover: 'naga', color: '#0c5c45' },
  { genre: 'Romance', cover: 'monsoon', color: '#93620f' },
  { genre: 'Drama', cover: 'rani', color: '#82265f' },
  { genre: 'System', cover: 'level', color: '#2c37a8' },
  { genre: 'Horror', cover: 'mettu', color: '#1c4f5e' },
  { genre: 'Thriller', cover: 'harbour', color: '#95491a' },
];
const QUICK = ['naga', 'romance', 'harbour'];

export default function Search() {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInputInstance>(null);
  const tile = Math.floor((Math.min(useWindowDimensions().width, 560) - 52) / 2);
  useCatalog((c) => c.version); // re-render once real series load

  const q = text.trim().toLowerCase();
  const found = q ? getAllSeries().filter((s) => [s.telugu, s.name, s.genre, s.narrator].join(' ').toLowerCase().includes(q)) : [];
  const clear = () => {
    setText('');
    input.current?.focus();
  };

  return (
    <Page>
      <H1>Search</H1>
      <View style={[f.box, focused && { borderColor: colors.brand }]}>
        <Icon name="search" color={colors.mute} />
        <TextInput
          ref={input}
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Series, genre or narrator"
          placeholderTextColor={colors.mute}
          selectionColor={colors.brand}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search"
          style={f.input}
        />
        {text ? (
          <Tap onPress={clear} accessibilityLabel="Clear" style={f.clear}>
            <Icon name="close" color={colors.mute} />
          </Tap>
        ) : null}
      </View>
      {!q ? (
        <>
          <HRow gap={8} style={{ marginBottom: 18 }}>
            {QUICK.map((x) => (
              <Chip key={x} label={x} onPress={() => setText(x)} />
            ))}
          </HRow>
          <View style={f.tiles}>
            {GENRE_TILES.map((g) => (
              <Tap key={g.genre} onPress={() => setText(g.genre)} accessibilityLabel={g.genre} style={[f.tile, { width: tile, backgroundColor: g.color }]}>
                <T w={700} s={18}>{g.genre}</T>
                <Image source={covers[g.cover]} style={f.tilePic} />
              </Tap>
            ))}
          </View>
        </>
      ) : found.length ? (
        <>
          <T c={colors.mute} style={{ marginHorizontal: 20, marginBottom: 14 }}>{`${found.length} series found`}</T>
          <Grid items={found} />
        </>
      ) : (
        <Empty title="Nothing found" text={`No series match “${text}”. Try a genre like Romance.`} />
      )}
    </Page>
  );
}

const f = StyleSheet.create({
  box: { height: 54, marginHorizontal: 20, marginBottom: 20, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 17, paddingRight: 7, borderRadius: 27, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: colors.surface2 },
  input: { flex: 1, height: '100%', fontFamily: 'TPSans-400', fontSize: 17, color: colors.ink, includeFontPadding: false, padding: 0, ...noOutline },
  clear: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 20 },
  tile: { height: 104, borderRadius: 18, overflow: 'hidden', justifyContent: 'center', paddingHorizontal: 15 },
  tilePic: { position: 'absolute', right: -14, bottom: -16, width: 82, height: 82, borderRadius: 12, transform: [{ rotate: '16deg' }] },
});
