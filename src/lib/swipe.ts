import { useEffect } from 'react';
import { Dimensions, useWindowDimensions } from 'react-native';
import { usePanGesture, type NativeGesture } from 'react-native-gesture-handler';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/* Letting go after a swipe must not count as a tap on the button below the finger. */
let busyUntil = 0;
export const startSwipe = () => {
  busyUntil = Infinity;
};
/** Runs after every touch, so it only counts when a swipe really started. */
export const endSwipe = () => {
  if (busyUntil === Infinity) busyUntil = Date.now() + 120;
};
export const isSwiping = () => Date.now() < busyUntil;

/** Distance in points that is enough to close. A quick flick closes sooner. */
const FAR = 60;

/**
 * For panels that come up from the bottom. The panel follows the finger down,
 * and closes the same way it opened. `y` is how far it is pushed down.
 * Pass the gesture of a list inside the panel, so both can work together.
 */
export function useSlideUpPanel(open: boolean, onClose: () => void, duration: number, scroll?: NativeGesture) {
  const { height: windowHeight } = useWindowDimensions();
  // On Android the window can be reported shorter than the real screen (system bars),
  // so use the taller one and some extra. Otherwise a strip stays visible at the bottom.
  const height = Math.max(windowHeight, Dimensions.get('screen').height) + 80;
  const y = useSharedValue(height);
  const scrollY = useSharedValue(0);
  /** Finger position where the panel began to move. Scrolling inside comes first. */
  const from = useSharedValue(0);

  useEffect(() => {
    y.set(withTiming(open ? 0 : height, { duration, easing: Easing.bezier(0.2, 0.85, 0.2, 1) }));
    if (open) scrollY.set(0);
  }, [open, height, duration, y, scrollY]);

  const pan = usePanGesture({
    enabled: open,
    activeOffsetY: 12,
    failOffsetX: [-24, 24],
    simultaneousWith: scroll,
    onActivate: (e) => {
      'worklet';
      from.set(e.translationY);
      scheduleOnRN(startSwipe);
    },
    onUpdate: (e) => {
      'worklet';
      if (scrollY.get() > 0) {
        from.set(e.translationY);
        return;
      }
      y.set(Math.max(0, e.translationY - from.get()));
    },
    onDeactivate: (e) => {
      'worklet';
      const moved = y.get();
      if (!e.canceled && (moved > FAR ? e.velocityY > -300 : moved > 20 && e.velocityY > 250)) {
        scheduleOnRN(onClose);
      } else {
        y.set(withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) }));
      }
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(endSwipe);
    },
  });
  // Once it is all the way down it is also hidden.
  const panelStyle = useAnimatedStyle(() => ({ opacity: y.get() >= height - 1 ? 0 : 1, transform: [{ translateY: y.get() }] }));
  return { y, scrollY, pan, panelStyle, windowHeight };
}
