import { cubicBezier, type CSSAnimationKeyframes } from 'react-native-reanimated';

export const ease = {
  out: cubicBezier(0.2, 0.85, 0.2, 1),
  pop: cubicBezier(0.2, 1.6, 0.4, 1),
  inOut: cubicBezier(0.6, 0, 0.3, 1),
  burst: cubicBezier(0.12, 0.7, 0.3, 1),
};
type Ease = (typeof ease)[keyof typeof ease] | 'linear' | 'ease-out';

/** Plays keyframes once (times in milliseconds) and keeps the last frame. */
export const once = (animationName: CSSAnimationKeyframes, animationDuration: number, animationDelay = 0, animationTimingFunction: Ease = ease.out) => ({
  animationName,
  animationDuration,
  animationDelay,
  animationTimingFunction,
  animationFillMode: 'both' as const,
});

export const riseIn: CSSAnimationKeyframes = {
  from: { opacity: 0, transform: [{ translateY: 16 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
};
