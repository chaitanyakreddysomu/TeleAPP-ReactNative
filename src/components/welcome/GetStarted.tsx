import { StyleSheet, View } from 'react-native';

import { colors, useSpace } from '@/theme';

import { Btn, T } from '../kit';
import { WelcomeBackdrop } from './Backdrop';

export function GetStarted({ onStart }: { onStart: () => void }) {
  const { dockBottom } = useSpace();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <WelcomeBackdrop />

      <View style={[g.bottom, { paddingBottom: dockBottom + 10 }]}>
        <T w={750} s={38} lh={1.12} style={{ letterSpacing: -0.4 }} accessibilityRole="header">Telugu stories you can listen to</T>
        <T s={17} lh={1.45} c="#c3c8d1" style={{ marginTop: 12, marginBottom: 26 }}>Fantasy, romance, horror and more. New episodes every day.</T>
        <Btn label="Get started" size={18} bg={colors.brand} color="#02151f" onPress={onStart} style={{ height: 58, borderRadius: 29 }} />
      </View>
    </View>
  );
}

const g = StyleSheet.create({
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
});
