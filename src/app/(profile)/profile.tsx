import { useFocusEffect } from 'expo-router';
import { isValidElement, useCallback, type ReactNode } from 'react';
import { View } from 'react-native';

import { RefreshCw } from 'lucide-react-native';

import { Icon, type LineIcon } from '@/components/Icon';
import { Btn, Page, T, Tap } from '@/components/kit';
import { ActivityList, Panel, PanelRow, WalletCard } from '@/components/wallet';
import { config } from '@/config';
import { logOut } from '@/lib/auth';
import { formatSize, refreshCacheSize, useCacheSize } from '@/lib/downloads';
import { openCoins, openLinked, openRefer } from '@/lib/nav';
import { closeMini } from '@/lib/player';
import { openSheet, toast, useData, useUi } from '@/lib/store';
import { checkForUpdate, currentVersion } from '@/lib/update';
import { colors } from '@/theme';

function openLogin() {
  closeMini();
  useUi.setState({ welcome: 'login' });
  useData.getState().setSession(null);
}

async function logOutOfAccount() {
  closeMini();
  await logOut(); // clears the real Telegram session (see lib/auth.ts), not just this screen's state
  useUi.setState({ welcome: 'start' });
  useData.getState().setSession(null);
}

export default function Profile() {
  const linked = useData((d) => d.phone && d.google);
  const cache = useCacheSize((c) => c.bytes);
  useFocusEffect(useCallback(() => void refreshCacheSize(), []));
  const activity = useData((d) => d.activity);
  const guest = useData((d) => d.session === 'guest');
  const name = useData((d) => d.profileName) ?? config.user.name;
  const handle = useData((d) => d.profileHandle) ?? config.user.handle;
  return (
    <Page>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 15, paddingHorizontal: 20, marginBottom: 22 }}>
        <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
          <T w={700} s={30} c="#03141d">{name[0]}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T w={700} s={23} lh={1.2} one>{name}</T>
          <T s={15.5} one c={colors.mute}>{handle}</T>
        </View>
      </View>
      <WalletCard
        right={<Btn label="Buy coins" onPress={openCoins} bg={colors.coinInk} color="#ffe3a0" icon={<Icon name="plus" size={19} color="#ffe3a0" />} style={{ height: 46 }} />}
      />
      <Panel>
        {guest ? <Item first icon="user" title="Log in" text="You are using the app without an account" onPress={openLogin} /> : null}
        <Item first={!guest} icon="gift" title="Refer & earn" text={`${config.referCoins} coins for every friend who joins`} onPress={openRefer} />
        <Item icon="link" title="Linked accounts" text={linked ? 'Phone and Google connected' : 'Add a phone number or Google'} onPress={openLinked}>
          {linked ? null : (
            <View style={{ backgroundColor: '#ff5b5b26', borderRadius: 11, paddingHorizontal: 10, paddingVertical: 2 }}>
              <T w={650} s={13} c="#ff8f8f">Attention</T>
            </View>
          )}
        </Item>
        <Item
          icon="trash"
          title="Clear cache"
          text={`${formatSize(cache)} cache stored on this phone`}
          chevron={false}
          onPress={() => (cache ? openSheet({ type: 'clear' }) : toast('No cache to clear'))}
        />
        <Item icon={<RefreshCw size={22} color="#d5d8de" />} title="Check for updates" text={`Version ${currentVersion()}`} chevron={false} onPress={() => void checkForUpdate()} />
        {guest ? null : (
          <Item icon="user" title="Log out" text="Sign back in any time with Telegram" chevron={false} onPress={() => void logOutOfAccount()} />
        )}
      </Panel>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginTop: 20, marginBottom: -8 }}>
        <T w={650} s={21}>Coin activity</T>
        <Tap onPress={openCoins} style={{ height: 44, justifyContent: 'center' }}>
          <T w={600} c={colors.brand}>See all</T>
        </Tap>
      </View>
      <ActivityList items={activity.slice(0, 3)} />
    </Page>
  );
}

type ItemProps = { icon: LineIcon | ReactNode; title: string; text: string; onPress: () => void; first?: boolean; chevron?: boolean; children?: ReactNode };
function Item({ icon, title, text, onPress, first, chevron = true, children }: ItemProps) {
  return (
    <PanelRow first={first} onPress={onPress} label={`${title}. ${text}`}>
      {isValidElement(icon) ? icon : <Icon name={icon as LineIcon} color="#d5d8de" />}
      <View style={{ flex: 1 }}>
        <T w={600} s={16.5} lh={1.25}>{title}</T>
        <T s={14} c={colors.mute}>{text}</T>
      </View>
      {children}
      {chevron ? <Icon name="next" color="#d5d8de" /> : null}
    </PanelRow>
  );
}
