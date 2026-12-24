import * as Clipboard from 'expo-clipboard';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { BackButton, Btn, Page, T } from '@/components/kit';
import { ActivityList } from '@/components/wallet';
import { config } from '@/config';
import { toast, useData } from '@/lib/store';
import { colors } from '@/theme';

const PREFIX = 'Referral: ';

export default function Refer() {
  const activity = useData((d) => d.activity);
  const referralLink = useData((d) => d.referralLink) ?? config.referLink;
  const friends = activity.filter((a) => a.title.startsWith(PREFIX)).map((a) => ({ ...a, title: a.title.slice(PREFIX.length) }));
  const copyLink = async () => {
    await Clipboard.setStringAsync(referralLink);
    toast('Link copied');
  };
  return (
    <Page>
      <BackButton />
      <View style={r.card}>
        <Gift />
        <T w={750} s={30} lh={1.06} style={{ maxWidth: 210 }}>Share stories, earn coins</T>
        <T lh={1.45} c="#e2f5ff" style={{ maxWidth: 200, marginTop: 8 }}>{`You get ${config.referCoins} coins each time someone new opens the app from your link.`}</T>
      </View>
      <View style={r.link}>
        <T s={16} one style={{ flex: 1 }}>{referralLink.replace('https://', '')}</T>
        <Btn label="Copy" bg={colors.brand} color="#02151f" onPress={copyLink} style={{ height: 46, paddingHorizontal: 20 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginHorizontal: 20, marginTop: 14 }}>
        <Stat value={friends.length} label={friends.length === 1 ? 'Friend joined' : 'Friends joined'} />
        <Stat value={friends.reduce((sum, a) => sum + a.coins, 0)} label="Coins earned" />
      </View>
      {friends.length ? <ActivityList items={friends} /> : null}
    </Page>
  );
}

const Stat = ({ value, label }: { value: number; label: string }) => (
  <View style={r.stat}>
    <T w={750} s={38} lh={1.08}>{value}</T>
    <T c={colors.mute}>{label}</T>
  </View>
);

const Gift = () => (
  <View style={r.gift}>
    <Svg width={170} height={170} viewBox="0 0 170 170">
      <Rect x={26} y={76} width={118} height={88} rx={10} fill="#f3c34e" />
      <Path d="M85 76h59v78a10 10 0 0 1-10 10H85z" fill="#d99f2b" />
      <Rect x={16} y={54} width={138} height={30} rx={9} fill="#ffdc7c" />
      <Path d="M85 54h60a9 9 0 0 1 9 9v12a9 9 0 0 1-9 9H85z" fill="#f0b844" />
      <Path d="M72 54h26v110H72z" fill="#fff" />
      <Path d="M85 54h13v110H85z" fill="#d7ecf6" />
      <Path d="M85 54C50 56 34 40 40 25s34-9 45 29zM85 54c35 2 51-14 45-29s-34-9-45 29z" fill="#fff" />
      <Path d="M85 54c-19-1-32-9-30-18s20-4 30 18zM85 54c19-1 32-9 30-18s-20-4-30 18z" fill="#0b6f9e" />
    </Svg>
  </View>
);

const r = StyleSheet.create({
  card: { marginHorizontal: 20, minHeight: 196, borderRadius: 26, paddingVertical: 24, paddingHorizontal: 22, backgroundColor: '#0b6f9e', overflow: 'hidden' },
  gift: { position: 'absolute', right: -22, bottom: -24, pointerEvents: 'none' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginTop: 14, padding: 8, paddingLeft: 18, borderRadius: 20, backgroundColor: colors.surface },
  stat: { flex: 1, borderRadius: 22, paddingTop: 18, paddingBottom: 14, paddingHorizontal: 18, backgroundColor: colors.surface },
});
