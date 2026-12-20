import { View } from 'react-native';

import { useUi } from '@/lib/store';

import { Solid } from './Icon';

/**
 * Logo at the top left of Home and Get started: 20 from the left, 8 below the top space.
 * While the opening animation runs, its logo flies into this place.
 */
export function HeaderLogo() {
  const landed = useUi((u) => u.splash === 'off');
  return (
    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: landed ? 1 : 0 }}>
      <Solid name="mic" color="#008ec4" />
    </View>
  );
}
