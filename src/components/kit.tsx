import { Image } from 'expo-image';
import { CircleCheckBig, Heart as HeartIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native';

import { GENRES, type Series } from '@/data/series';
import { getCover } from '@/data/images';
import { goBack, openSeries } from '@/lib/nav';
import { useData } from '@/lib/store';
import { isSwiping } from '@/lib/swipe';
import { colors, useSpace } from '@/theme';

import { Icon, Solid, type LineIcon } from './Icon';

type Weight = 400 | 500 | 550 | 600 | 650 | 700 | 750 | 800;
type TProps = TextProps & { w?: Weight; s?: number; lh?: number; c?: string; one?: boolean };
/** Text. w = weight, s = size, lh = line height multiplier, c = colour, one = keep on one line. */
export function T({ w = 400, s = 15, lh = 1.35, c = colors.ink, one, style, ...rest }: TProps) {
  return (
    <Text
      maxFontSizeMultiplier={1.15}
      numberOfLines={one ? 1 : undefined}
      {...rest}
      style={[{ fontFamily: `TPSans-${w}`, fontSize: s, lineHeight: Math.round(s * lh), color: c, includeFontPadding: false }, style]}
    />
  );
}

/** Pressable that shrinks a little while pressed. */
export function Tap({ style, shrink = 0.96, onPress, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; shrink?: number }) {
  return <Pressable accessibilityRole="button" {...rest} onPress={(e) => (isSwiping() ? undefined : onPress?.(e))} style={({ pressed }) => [style, pressed && { transform: [{ scale: shrink }] }]} />;
}

type BtnProps = { label: string; onPress: () => void; bg?: string; color?: string; icon?: ReactNode; style?: StyleProp<ViewStyle>; size?: number };
export function Btn({ label, onPress, bg = '#fff', color = colors.dark, icon, style, size = 17 }: BtnProps) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label} style={[k.btn, { backgroundColor: bg }, style]}>
      {icon}
      <T w={700} s={size} c={color} one>{label}</T>
    </Tap>
  );
}

type RoundProps = { icon?: LineIcon; children?: ReactNode; label: string; onPress: () => void; size?: number; bg?: string; style?: StyleProp<ViewStyle> };
export function Round({ icon, children, label, onPress, size = 50, bg = '#ffffff1f', style }: RoundProps) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label} hitSlop={4} style={[k.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }, style]}>
      {children ?? (icon && <Icon name={icon} />)}
    </Tap>
  );
}

export function Heart({ id, size = 22, color = colors.ink }: { id: string; size?: number; color?: string }) {
  const on = useData((d) => d.saved.includes(id));
  return <HeartIcon size={size} color={color} fill={on ? color : 'transparent'} strokeWidth={1.9} />;
}

export function HRow({ children, gap = 14, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0 }, style]} contentContainerStyle={{ paddingHorizontal: 20, gap }}>
      {children}
    </ScrollView>
  );
}

export function Section({ title, onMore, children }: { title: string; onMore: () => void; children: ReactNode }) {
  return (
    <View style={{ marginTop: 32 }}>
      <View style={k.sectionHead}>
        <T w={650} s={21} lh={1.1}>{title}</T>
        <Tap onPress={onMore} accessibilityLabel={`See all, ${title}`} style={k.more}>
          <T w={600} c="#b9bec8">See all</T>
          <Icon name="next" size={16} color="#b9bec8" width={2.2} />
        </Tap>
      </View>
      {children}
    </View>
  );
}

export function Card({ s, width = 148 }: { s: Series; width?: number }) {
  return (
    <Tap onPress={() => openSeries(s.id)} accessibilityLabel={`${s.name}, ${s.episodes} episodes`} style={{ width }}>
      <View>
        <Image source={getCover(s.id)} style={{ width, height: width, borderRadius: 14, backgroundColor: colors.surface2 }} transition={150} />
        {s.isPaid || s.fullPrice ? (
          <View style={k.crown}>
            <Solid name="crown" size={14} color={colors.coin} />
          </View>
        ) : null}
        {s.completed ? (
          <View style={k.done}>
            <CircleCheckBig size={16} color="#1a6b3c" strokeWidth={2.2} />
          </View>
        ) : null}
      </View>
      <T w={600} s={16} lh={1.2} one style={{ marginTop: 10 }}>{s.name}</T>
      <T s={13.5} c={colors.mute} one style={{ marginTop: 1 }}>{s.episodes} episodes</T>
    </Tap>
  );
}

export function Grid({ items }: { items: Series[] }) {
  const width = Math.floor((Math.min(useWindowDimensions().width, 560) - 54) / 2);
  return (
    <View style={k.grid}>
      {items.map((s) => <Card key={s.id} s={s} width={width} />)}
    </View>
  );
}

type ChipProps = { label: string; on?: boolean; icon?: LineIcon; onPress: () => void; disabled?: boolean };
/** Pill button. With an icon it is gold, to stand out from the others. Disabled chips stay visible but dim, and ignore taps - for showing locked content's shape without letting it be opened. */
export function Chip({ label, on, icon, onPress, disabled }: ChipProps) {
  const color = on ? colors.dark : icon ? colors.coin : '#d5d8de';
  return (
    <Tap
      onPress={disabled ? undefined : onPress}
      accessibilityLabel={label}
      accessibilityState={{ selected: !!on, disabled: !!disabled }}
      style={[k.chip, icon && { paddingLeft: 13, backgroundColor: '#f3c34e21' }, on && { backgroundColor: '#fff' }, disabled && { opacity: 0.45 }]}
    >
      {icon ? <Icon name={icon} size={18} color={color} width={2.1} /> : null}
      <T w={550} s={15.5} c={color}>{label}</T>
    </Tap>
  );
}

export type GenreFilter = (typeof GENRES)[number];
export function GenreChips({ value, onChange }: { value: GenreFilter; onChange: (g: GenreFilter) => void }) {
  return (
    <HRow gap={8} style={{ marginBottom: 18 }}>
      {GENRES.map((g) => <Chip key={g} label={g} on={g === value} onPress={() => onChange(g)} />)}
    </HRow>
  );
}

/** Scrolling page with the right space for the notch and the bottom bar. */
export function Page({ children }: { children: ReactNode }) {
  const { top, scrollBottom } = useSpace();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: top + 12, paddingBottom: scrollBottom }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {children}
    </ScrollView>
  );
}
export const H1 = ({ children }: { children: ReactNode }) => (
  <T w={700} s={32} lh={1.1} style={{ paddingHorizontal: 20, marginBottom: 18 }} accessibilityRole="header">{children}</T>
);

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 50, paddingHorizontal: 40 }}>
      <T w={650} s={20} style={{ marginBottom: 4, textAlign: 'center' }}>{title}</T>
      <T s={16} c={colors.mute} lh={1.45} style={{ textAlign: 'center', marginBottom: 18 }}>{text}</T>
      {children}
    </View>
  );
}

const k = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  btn: { height: 50, paddingHorizontal: 26, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 10, marginBottom: 6 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 44, paddingHorizontal: 10 },
  crown: { position: 'absolute', left: 8, top: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: '#000000a8', alignItems: 'center', justifyContent: 'center' },
  done: { position: 'absolute', right: 8, top: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: '#c3f0d2', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 22, paddingHorizontal: 20 },
  chip: { flexDirection: 'row', gap: 7, height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
});

export const BackButton = () => (
  <Round icon="back" size={42} bg={colors.surface2} label="Back" onPress={goBack} style={{ marginLeft: 20, marginBottom: 16 }} />
);
