import { useEffect } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { ease } from '@/lib/motion';
import { useUi } from '@/lib/store';
import { colors } from '@/theme';

import { GetStarted } from './GetStarted';
import { Login } from './Login';

const show = (step: 'start' | 'login') => useUi.setState({ welcome: step });

/** Shown until the user logs in or skips: Get started, then Login. */
export function Welcome() {
  const login = useUi((u) => u.welcome === 'login');
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (!login) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      show('start');
      return true;
    });
    return () => sub.remove();
  }, [login]);

  const slide = { transitionProperty: 'transform' as const, transitionDuration: 420, transitionTimingFunction: ease.out };
  return (
    <Animated.View exiting={FadeOut.duration(380)} style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, slide, { pointerEvents: login ? 'none' : 'auto', transform: [{ translateX: login ? -width * 0.3 : 0 }] }]}>
        <View style={{ flex: 1 }} accessibilityElementsHidden={login} importantForAccessibility={login ? 'no-hide-descendants' : 'auto'}>
          <GetStarted onStart={() => show('login')} />
        </View>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, slide, { pointerEvents: login ? 'auto' : 'none', transform: [{ translateX: login ? 0 : width + 20 }] }]}>
        <View style={{ flex: 1 }} accessibilityElementsHidden={!login} importantForAccessibility={login ? 'auto' : 'no-hide-descendants'}>
          <Login onBack={() => show('start')} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}
