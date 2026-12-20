import { useEffect, useState } from 'react';
import Animated from 'react-native-reanimated';

import { ease } from '@/lib/motion';
import { useUi } from '@/lib/store';
import { colors, useSpace } from '@/theme';

import { T } from './kit';

/** Small white message at the top. Call toast('text') from anywhere. */
export function Toast() {
  const toast = useUi((u) => u.toast);
  const { top } = useSpace();
  // The last message stays in place while the bubble slides away.
  const [shown, setShown] = useState(toast);
  if (toast && toast !== shown) setShown(toast);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useUi.setState({ toast: null }), 1900);
    return () => clearTimeout(t);
  }, [toast]);

  const on = !!toast;
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        top: top + 10,
        alignSelf: 'center',
        pointerEvents: 'none',
        backgroundColor: '#fff',
        borderRadius: 22,
        paddingVertical: 11,
        paddingHorizontal: 20,
        opacity: on ? 1 : 0,
        transform: [{ translateY: on ? 0 : -110 }],
        transitionProperty: ['opacity', 'transform'],
        transitionDuration: 350,
        transitionTimingFunction: ease.out,
      }}
    >
      <T w={650} one c={colors.dark}>{shown?.text ?? ''}</T>
    </Animated.View>
  );
}
