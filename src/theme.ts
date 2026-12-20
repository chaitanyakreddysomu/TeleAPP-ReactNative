import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const colors = {
  bg: '#060709',
  surface: '#121419',
  surface2: '#1c1f26',
  line: '#ffffff14',
  ink: '#f5f6f8',
  mute: '#a0a6b1',
  brand: '#18a8ea',
  coin: '#f3c34e',
  coinInk: '#2a1a00',
  dark: '#08090b',
  green: '#5fd996',
  red: '#ff8080',
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `percent` of colour a blended into colour b (same as CSS color-mix). */
export function mix(a: string, b: string, percent: number) {
  const x = rgb(a);
  const y = rgb(b);
  const p = percent / 100;
  return '#' + x.map((v, i) => Math.round(v * p + y[i] * (1 - p)).toString(16).padStart(2, '0')).join('');
}

/** Adds opacity (0 to 1) to a #rrggbb colour. */
export const alpha = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

/** Browsers draw their own frame around a focused text box. Our boxes show focus themselves. */
export const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/** Shared spacing that depends on the notch and the bottom system bar. */
export function useSpace() {
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'web' ? 6 : insets.top + 2;
  const dockBottom = insets.bottom > 0 ? insets.bottom + 4 : 18;
  return { top, dockBottom, scrollBottom: 172 + dockBottom, barHeight: top + 60 };
}
