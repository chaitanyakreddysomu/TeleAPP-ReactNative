import type { ImageColorsResult } from 'react-native-image-colors';

/*
 * Turns the colours found in a cover into the theme of its series: a light, clear colour
 * for buttons and highlights, and a deep shade of the same colour for behind the player.
 */

/** Asked as "fallback", so a colour the cover does not have can be told apart from a real one. */
export const NOT_FOUND = '#010203';

/** Covers with almost no colour in them stay grey instead of getting an invented colour. */
const GREY = 0.12;
/** Accent lightness, fixed regardless of the cover's own brightness - only its hue (and some saturation) comes from the cover. */
const ACCENT_L = 0.74;

type Hsl = { h: number; s: number; l: number };

function toHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (!d) return { h: 0, s: 0, l };
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
}

const channels = ({ h, s, l }: Hsl) =>
  [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
const toHex = (c: Hsl) => '#' + channels(c).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

const isColor = (c?: string): c is string => !!c && /^#[0-9a-f]{6}$/i.test(c) && c.toLowerCase() !== NOT_FOUND;

/** Null when nothing usable was found. */
export function coverTheme(found: ImageColorsResult): { accent: string; deep: string } | null {
  if (found.platform === 'ios') return null; // Android only app. The web result is for checking on a computer.
  const strong = [found.lightVibrant, found.vibrant].filter(isColor);
  const soft = [found.lightMuted, found.muted, found.darkVibrant, found.dominant].filter(isColor);

  // The light, strong colours first. Otherwise the most colourful of the rest.
  const colourful = (list: string[]) => list.filter((c) => toHsl(c).s > GREY);
  const pick = colourful(strong)[0] ?? colourful(soft).sort((a, b) => toHsl(b).s - toHsl(a).s)[0] ?? soft[0] ?? strong[0];
  if (!pick) return null;

  const from = toHsl(pick);
  const color = { h: from.h, s: from.s > GREY ? Math.max(0.55, Math.min(0.9, from.s)) : 0.5, l: ACCENT_L };
  return { accent: toHex(color), deep: toHex({ h: color.h, s: Math.min(color.s, 0.6), l: 0.19 }) };
}
