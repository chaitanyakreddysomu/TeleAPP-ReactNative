import { StyleSheet, TextInput, View } from 'react-native';

import { BackButton, Btn, Page, T, Tap } from '@/components/kit';
import { payWithUpi } from '@/components/sheets/coins';
import { ActivityList, WalletCard } from '@/components/wallet';
import { config } from '@/config';
import { toast, useData, useUi } from '@/lib/store';
import { colors, noOutline } from '@/theme';

const setPack = (pack: number) => useUi.setState({ pack });
const MIN_COINS = 25;
const MAX_COINS = 2000;

export default function Coins() {
  const pack = useUi((u) => u.pack);
  const activity = useData((d) => d.activity);
  return (
    <Page>
      <BackButton />
      <WalletCard showSum right={<T w={600} s={15.5} c={colors.coinInk}>1 coin = ₹1</T>} />
      <View style={c.packs}>
        {config.coinPacks.map((n) => {
          const on = n === pack;
          return (
            <Tap key={n} onPress={() => setPack(n)} accessibilityLabel={`${n} coins`} accessibilityState={{ selected: on }} style={[c.pack, on && c.packOn]}>
              <T w={750} s={25} lh={1.15}>{n}</T>
              <T s={14} lh={1.15} c={on ? colors.coin : colors.mute}>coins</T>
            </Tap>
          );
        })}
      </View>
      <View style={{ marginHorizontal: 20, marginVertical: 16 }}>
        <T c={colors.mute}>Or enter your own amount</T>
        <TextInput
          value={pack ? String(pack) : ''}
          onChangeText={(t) => setPack(Number(t.replace(/\D/g, '')))}
          inputMode="numeric"
          maxLength={5}
          selectionColor={colors.coin}
          accessibilityLabel="Amount of coins"
          style={c.input}
        />
      </View>
      <Btn
        label={pack ? `Pay ₹${pack}` : 'Enter an amount'}
        bg={colors.brand}
        color="#02151f"
        style={{ marginHorizontal: 20 }}
        onPress={() => {
          if (!pack) return toast('Enter an amount first');
          if (pack < MIN_COINS) return toast(`Minimum amount is ${MIN_COINS} coins`);
          if (pack > MAX_COINS) return toast(`Maximum amount is ${MAX_COINS} coins`);
          payWithUpi(pack);
        }}
      />
      <T w={650} s={21} style={{ marginHorizontal: 20, marginTop: 30 }}>Coin activity</T>
      <ActivityList items={activity} />
    </Page>
  );
}

const c = StyleSheet.create({
  packs: { flexDirection: 'row', gap: 9, marginHorizontal: 20, marginTop: 20 },
  pack: { flex: 1, height: 88, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  packOn: { borderWidth: 2, borderColor: colors.coin, backgroundColor: '#f3c34e1c' },
  input: { height: 54, marginTop: 7, paddingHorizontal: 18, paddingVertical: 0, borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: '#fff', fontFamily: 'TPSans-650', fontSize: 19, includeFontPadding: false, ...noOutline },
});
