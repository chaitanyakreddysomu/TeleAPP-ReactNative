import { useFonts } from 'expo-font';
import { DarkTheme, ThemeProvider } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Dock } from '@/components/Dock';
import { Player } from '@/components/Player';
import { RecordingCover } from '@/components/RecordingCover';
import { SheetHost } from '@/components/sheets/SheetHost';
import { Splash } from '@/components/Splash';
import { Toast } from '@/components/Toast';
import { TopPopup } from '@/components/TopPopup';
import { Welcome } from '@/components/welcome/Welcome';
import { loadAppConfig, loadPlaylists } from '@/lib/catalog';
import { initNotifications, initNotificationTapHandling } from '@/lib/notifications';
import { registerPush } from '@/lib/push';
import { checkSession } from '@/lib/session';
import { openSheet, toast, useData, useLoaded, useUi, waitingTotal } from '@/lib/store';
import { colors } from '@/theme';

const COIN_POLL_MS = 5000;

SplashScreen.preventAutoHideAsync();

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg } };

export default function RootLayout() {
  const [loaded, error] = useFonts({
    'TPSans-400': require('@/assets/fonts/TPSans-400.ttf'),
    'TPSans-500': require('@/assets/fonts/TPSans-500.ttf'),
    'TPSans-550': require('@/assets/fonts/TPSans-550.ttf'),
    'TPSans-600': require('@/assets/fonts/TPSans-600.ttf'),
    'TPSans-650': require('@/assets/fonts/TPSans-650.ttf'),
    'TPSans-700': require('@/assets/fonts/TPSans-700.ttf'),
    'TPSans-750': require('@/assets/fonts/TPSans-750.ttf'),
    'TPSans-800': require('@/assets/fonts/TPSans-800.ttf'),
  });
  const dataLoaded = useLoaded();
  const session = useData((d) => d.session);

  // "account" only means the local welcome flow is past login - it's also
  // set for a Skip sign in test session, which has no real server session at
  // all, so this checks the real stored initData (see lib/api.ts) before
  // calling anything that needs it. If it is missing, checkSession opens the
  // login screen; if the server refuses it later, lib/session.ts does the same.
  useEffect(() => {
    if (!session) return;
    checkSession().then((real) => {
      if (!real || session !== 'account') return;
      void initNotifications();
      initNotificationTapHandling();
      loadPlaylists().catch((err) => err?.status !== 401 && toast(err?.message || 'Could not load series from server'));
      useData.getState().syncCoins().catch((err) => toast(err?.message || 'Could not sync coins'));
      void registerPush();
    });
  }, [session]);

  // Hero picks/note/popup are public and apply to guests too, unlike
  // syncCoins above which needs a real account.
  useEffect(() => {
    if (!session) return;
    void loadAppConfig();
  }, [session]);

  // Coin top-ups are approved by the admin in Telegram, not in this app - the
  // user switches away to pay/wait, then comes back. The web Mini App gets a
  // fresh /api/whoami "for free" because Telegram remounts it on reopen; this
  // app has to ask for it explicitly when it returns to the foreground, or a
  // just-approved balance would only show up after the next full restart.
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    if (session !== 'account') return;
    const sub = AppState.addEventListener('change', (next) => {
      const resumed = !!appState.current?.match(/inactive|background/) && next === 'active';
      appState.current = next;
      if (!resumed) return;
      const returningFromUpi = useUi.getState().awaitingUpiReturn;
      if (returningFromUpi) useUi.setState({ awaitingUpiReturn: false });
      checkSession().then(async (real) => {
        if (!real) return;
        await useData.getState().syncCoins().catch(() => {});
        // There's no QR popup left on screen to show this is in progress -
        // surface the same "Waiting for review" feedback here instead, once,
        // right after handing off to the UPI app and coming back.
        if (returningFromUpi && useData.getState().claim) openSheet({ type: 'review', sent: false });
      });
    });
    return () => sub.remove();
  }, [session]);

  // This isn't a website - there's no tab to just refresh after the admin
  // approves in Telegram. While a coin request is pending, poll for the
  // admin's decision every few seconds so it lands on its own, foreground or
  // not, and pop the same "Payment approved" sheet the dev-only test button
  // shows (or say so if it was rejected instead).
  useEffect(() => {
    if (session !== 'account') return;
    const tick = async () => {
      const before = useData.getState();
      const waitingBefore = waitingTotal(before.waiting);
      if (!waitingBefore) return;
      const real = await checkSession();
      if (!real) return;
      const coinsBefore = before.coins;
      try {
        await useData.getState().syncCoins();
      } catch {
        return;
      }
      const after = useData.getState();
      if (waitingTotal(after.waiting) > 0) return; // still pending
      if (after.coins > coinsBefore) {
        // The backend's push (see lib/push.ts) already covers the "coins
        // added" notification, including while the app is backgrounded/closed -
        // this sheet is just the in-app feedback for whoever's looking right now.
        openSheet({ type: 'approved', before: coinsBefore, added: after.coins - coinsBefore });
      } else {
        toast('Your coin request was not approved. Please contact support.');
      }
    };
    const id = setInterval(tick, COIN_POLL_MS);
    return () => clearInterval(id);
  }, [session]);

  if ((!loaded && !error) || !dataLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <View style={{ flex: 1 }} onLayout={() => SplashScreen.hide()}>
          {session ? (
            <View style={{ flex: 1 }}>
              {/* The note banner was pulled - its scroll animation at the root
                  of the tree was causing serious lag across the whole app. */}
              <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }} tabBar={(props) => <Dock {...props} />}>
                <Tabs.Screen name="(home)" />
                <Tabs.Screen name="(library)" />
                <Tabs.Screen name="(profile)" />
                <Tabs.Screen name="(search)" />
              </Tabs>
              <TopPopup />
            </View>
          ) : (
            <Welcome />
          )}
          <Player />
          <SheetHost />
          <Splash />
          <Toast />
          <RecordingCover />
        </View>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
