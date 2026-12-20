import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { openSheet, useData, waitingTotal, type Activity } from '@/lib/store';
import { colors } from '@/theme';

import { Icon } from './Icon';
import { T, Tap } from './kit';

const showReview = () => openSheet({ type: 'review', sent: false });

/** Gold card: current coins, and coins still waiting for the admin. */
export function WalletCard({ right, showSum }: { right: ReactNode; showSum?: boolean }) {
  const coins = useData((d) => d.coins);
  const waiting = useData((d) => waitingTotal(d.waiting));
  return (
    <LinearGradient colors={['#ffdc7c', '#eeb233', '#d8921c']} locations={[0, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={w.card}>
      <View style={w.art}>
        <Icon name="coin" size={190} color="#ffffff30" width={1.1} />
      </View>
      <T w={600} s={15.5} c={colors.coinInk}>Your coins</T>
      <View style={w.line}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 }}>
          <T w={800} s={60} lh={1} c={colors.coinInk} style={{ letterSpacing: -1.8 }}>{coins}</T>
          {showSum && waiting ? <T w={700} s={34} lh={1} one c="#2a1a0099" style={{ marginLeft: 8 }}>{`+ ${waiting}`}</T> : null}
        </View>
        {right}
      </View>
      {waiting ? (
        <Tap shrink={0.98} style={w.wait} onPress={showReview} accessibilityLabel={`${waiting} coins waiting for review`}>
          <Icon name="clock" size={19} color={colors.coinInk} />
          <T w={600} one c={colors.coinInk} style={{ flex: 1 }}>{`+${waiting} in review`}</T>
          <T w={750} one c={colors.coinInk}>{`${coins + waiting} after approval`}</T>
        </Tap>
      ) : null}
    </LinearGradient>
  );
}

export function ActivityList({ items }: { items: Activity[] }) {
  return (
    <Panel>
      {items.map((a, i) => (
        <PanelRow key={items.length - i} first={i === 0} onPress={a.waiting ? showReview : undefined}>
          <View style={{ flex: 1 }}>
            <T w={600} s={16.5} lh={1.25} one>{a.title}</T>
            <T s={14} c={colors.mute}>{a.waiting ? 'Waiting for admin review' : a.date}</T>
          </View>
          <T w={700} s={16} c={a.waiting ? colors.coin : a.coins > 0 ? colors.green : '#d5d8de'}>{`${a.coins > 0 ? '+' : '−'}${Math.abs(a.coins)} coins`}</T>
        </PanelRow>
      ))}
    </Panel>
  );
}

export const Panel = ({ children }: { children: ReactNode }) => <View style={w.panel}>{children}</View>;

type RowProps = { children: ReactNode; onPress?: () => void; first?: boolean; label?: string };
export function PanelRow({ children, onPress, first, label }: RowProps) {
  const style = [w.row, !first && { borderTopWidth: 1, borderTopColor: colors.line }];
  if (!onPress) return <View style={style}>{children}</View>;
  return <Tap shrink={0.99} onPress={onPress} style={style} accessibilityLabel={label}>{children}</Tap>;
}

const w = StyleSheet.create({
  card: { marginHorizontal: 20, borderRadius: 26, padding: 22, overflow: 'hidden' },
  art: { position: 'absolute', right: -34, top: -26, pointerEvents: 'none' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  wait: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 15, backgroundColor: '#2a1a001f' },
  panel: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, backgroundColor: colors.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, paddingHorizontal: 16 },
});
