import { View } from 'react-native';

import { Icon, type LineIcon } from '@/components/Icon';
import { BackButton, H1, Page, T } from '@/components/kit';
import { Panel, PanelRow } from '@/components/wallet';
import { openSheet, toast, useData } from '@/lib/store';
import { colors } from '@/theme';

export default function Linked() {
  const phone = useData((d) => d.phone);
  const phoneNumber = useData((d) => d.phoneNumber);
  const google = useData((d) => d.google);
  const googleEmail = useData((d) => d.googleEmail);
  return (
    <Page>
      <BackButton />
      <H1>Linked accounts</H1>
      <T s={16} lh={1.45} c={colors.mute} style={{ marginHorizontal: 20, marginTop: -8, marginBottom: 4 }}>
        Keep your coins and downloads safe if you change phones.
      </T>
      <Panel>
        <Account first what="phone" icon="phone" title="Phone number" text={phone && phoneNumber ? phoneNumber : 'Share it from Telegram'} done={phone} />
        <Account what="google" icon="user" title="Google account" text={google && googleEmail ? googleEmail : 'Sign in on any device'} done={google} />
      </Panel>
    </Page>
  );
}

type AccountProps = { what: 'phone' | 'google'; icon: LineIcon; title: string; text: string; done: boolean; first?: boolean };
function Account({ what, icon, title, text, done, first }: AccountProps) {
  return (
    <PanelRow first={first} label={title} onPress={() => (done ? toast('Already linked') : openSheet({ type: 'link', what }))}>
      <Icon name={icon} color="#d5d8de" />
      <View style={{ flex: 1 }}>
        <T w={600} s={16.5} lh={1.25}>{title}</T>
        <T s={14} c={colors.mute}>{text}</T>
      </View>
      <T w={700} s={16} c={done ? colors.green : colors.brand}>{done ? 'Linked' : 'Add'}</T>
    </PanelRow>
  );
}
