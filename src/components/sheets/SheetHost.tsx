import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useNativeGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle } from 'react-native-reanimated';

import { closeSheet, useUi, type SheetState } from '@/lib/store';
import { useSlideUpPanel } from '@/lib/swipe';
import { useSpace } from '@/theme';

import { ApprovedSheet, PaySheet, ReviewSheet } from './coins';
import { AboutSheet, ClearSheet, EpisodesSheet, LinkSheet, RepeatSheet, SleepSheet, SpeedSheet } from './simple';
import { UpdateSheet } from './update';
import { FreeWallSheet, UnlockSheet, WonSheet } from './unlock';

/** Every popup slides up from here, over the player and the bottom bar. */
export function SheetHost() {
  const sheet = useUi((u) => u.sheet);
  // Keep the last popup on screen while it slides away.
  const [view, setView] = useState<{ sheet: SheetState; id: number } | null>(null);
  if (sheet && sheet !== view?.sheet) setView({ sheet, id: (view?.id ?? 0) + 1 });

  const { dockBottom } = useSpace();
  const open = !!sheet;

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeSheet();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const scroll = useNativeGesture({});
  const { y, scrollY, pan, panelStyle, windowHeight } = useSlideUpPanel(open, closeSheet, 380, scroll);
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, windowHeight * 0.6], [1, 0], 'clamp') }));
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: open ? 'auto' : 'none', justifyContent: 'flex-end' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000000a6' }, shade]}>
        <Pressable style={{ flex: 1 }} onPress={closeSheet} accessibilityLabel="Close" />
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          accessibilityViewIsModal={open}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[s.panel, { maxHeight: windowHeight * 0.92 }, panelStyle]}
        >
          <GestureDetector gesture={scroll}>
            <Animated.ScrollView
              bounces={false}
              overScrollMode="never"
              showsVerticalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={onScroll}
              contentContainerStyle={{ paddingBottom: Math.max(26, dockBottom + 4) }}
            >
              {view ? <Content key={view.id} sheet={view.sheet} /> : null}
            </Animated.ScrollView>
          </GestureDetector>
          <View style={s.handle} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: '#181b21', borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' },
  handle: { position: 'absolute', top: 9, alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: '#ffffff40', pointerEvents: 'none' },
});

function Content({ sheet }: { sheet: SheetState }): ReactNode {
  switch (sheet.type) {
    case 'unlock':
      return <UnlockSheet want={sheet.want} />;
    case 'freeDone':
      return <FreeWallSheet id={sheet.id} />;
    case 'won':
      return <WonSheet want={sheet.want} before={sheet.before} />;
    case 'pay':
      return <PaySheet amount={sheet.amount} />;
    case 'review':
      return <ReviewSheet sent={sheet.sent} />;
    case 'approved':
      return <ApprovedSheet before={sheet.before} added={sheet.added} />;
    case 'sleep':
      return <SleepSheet />;
    case 'speed':
      return <SpeedSheet />;
    case 'repeat':
      return <RepeatSheet />;
    case 'episodes':
      return <EpisodesSheet />;
    case 'clear':
      return <ClearSheet />;
    case 'link':
      return <LinkSheet what={sheet.what} />;
    case 'about':
      return <AboutSheet id={sheet.id} />;
    case 'update':
      return <UpdateSheet version={sheet.version} url={sheet.url} />;
  }
}
