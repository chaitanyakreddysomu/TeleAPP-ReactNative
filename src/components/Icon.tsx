import type { ReactElement } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

/* Line icons */
const line = {
  home: <><Path d="M3.5 10.5 12 3.5l8.500 7V19a1.800 1.800 0 0 1-1.800 1.800H5.300A1.800 1.800 0 0 1 3.500 19z" /><Path d="M9.500 20.500v-6h5v6" /></>,
  search: <><Circle cx={11} cy={11} r={6.8} /><Path d="m20.500 20.500-4.600-4.600" /></>,
  library: <><Rect x={3.5} y={4} width={5} height={16} rx={1} /><Path d="M3.500 8h5M3.500 16h5" /><Rect x={8.5} y={4} width={4.5} height={16} rx={1} /><Path d="m14.300 5.500 4.300-1 3 14.500-4.300 1zM15.100 9.300l4.300-1M16.500 16.200l4.300-1" /></>,
  heart: <Path d="M12 20.300C6 16 3.200 12.700 3.200 9.200A4.700 4.700 0 0 1 12 6.800a4.700 4.700 0 0 1 8.800 2.400c0 3.500-2.800 6.800-8.800 11.100z" />,
  clock: <><Circle cx={12} cy={12} r={8.8} /><Path d="M12 7v5" /><Path d="M12 12V8.800" /><Path d="m12 12 3.300 2" /></>,
  user: <><Circle cx={12} cy={8} r={4} /><Path d="M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6" /></>,
  eye: <><Path d="M2.500 12S6 5.800 12 5.800 21.500 12 21.500 12 18 18.200 12 18.200 2.500 12 2.500 12z" /><Circle cx={12} cy={12} r={2.9} /></>,
  eyeOff: <Path d="M4 4l16 16M9.900 6a9 9 0 0 1 2.100-.2c6 0 9.500 6.200 9.500 6.200a16 16 0 0 1-2.700 3.400M6.500 7.600A15.500 15.500 0 0 0 2.500 12S6 18.200 12 18.200a9 9 0 0 0 4.800-1.400M10 10a2.900 2.900 0 0 0 4 4" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  check: <Path d="m5 12.500 4.800 4.700L19.500 7" />,
  back: <Path d="M19 12H5M11.500 5.500 5 12l6.500 6.500" />,
  down: <Path d="m5.500 9 6.500 6.500L18.500 9" />,
  next: <Path d="m9 5.500 6.500 6.500L9 18.500" />,
  close: <Path d="m6 6 12 12M18 6 6 18" />,
  share: <><Path d="M12 15.500V3.500M7.500 7.500 12 3.500l4.500 4" /><Path d="M5 12.500v6.200c0 1 .8 1.800 1.800 1.800h10.400c1 0 1.800-.8 1.800-1.800v-6.200" /></>,
  download: <Path d="M12 4v11M7.500 11 12 15.500l4.500-4.500M5 20h14" />,
  trash: <Path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 13h9.400l.8-13M10 11v5.500M14 11v5.500" />,
  gift: <><Rect x={4} y={11.5} width={16} height={9} rx={1.5} /><Path d="M3 7.800h18v3.700H3zM12 7.800v12.700M12 7.800C9 8 6.800 7 7 5c.2-1.600 2.500-2.300 3.700-.8.700.9 1.100 2.200 1.300 3.600.2-1.400.6-2.700 1.300-3.600C14.500 2.700 16.800 3.400 17 5c.2 2-2 3-5 2.800z" /></>,
  link: <Path d="M9.500 16.500H8a4.500 4.500 0 0 1 0-9h1.500M14.500 7.500H16a4.500 4.500 0 0 1 0 9h-1.500M8.500 12h7" />,
  phone: <><Rect x={7} y={2.8} width={10} height={18.4} rx={2.3} /><Path d="M11 18.300h2" /></>,
  repeatOff: <Path d="M4 12h14.500M13.500 7l5 5-5 5" />,
  repeat: <Path d="M17 2.8 20.2 6 17 9.2M3.8 11.500V9.500A3.500 3.500 0 0 1 7.300 6h12.900M7 21.200 3.800 18 7 14.800M20.200 12.500v2a3.500 3.500 0 0 1-3.500 3.500H3.800" />,
  repeatOne: <><Path d="M17 2.800 20.200 6 17 9.200M3.800 11.500V9.500A3.500 3.500 0 0 1 7.300 6h12.900M7 21.200 3.800 18 7 14.800M20.200 12.500v2a3.500 3.500 0 0 1-3.500 3.500H3.800" /><Path d="M10.900 10.700l1.500-.9v4.600" /></>,
  moon: <Path d="M20 14.500A8.200 8.200 0 1 1 10 4a6.600 6.600 0 0 0 10 10.500z" />,
  list: <Path d="M8.500 6.500H20M8.500 12H20M8.500 17.500H20M4 6.500h.01M4 12h.01M4 17.500h.01" />,
  back10: <><Path d="M5.200 8.500A8.300 8.300 0 1 1 3.700 13" /><Path d="M4.500 4v4.800h4.800" /></>,
  forward10: <><Path d="M18.800 8.500a8.300 8.300 0 1 0 1.500 4.500" /><Path d="M19.500 4v4.800h-4.800" /></>,
  coin: <><Circle cx={12} cy={12} r={9} /><Circle cx={12} cy={12} r={5.6} /></>,
  playCircle: <><Circle cx={12} cy={12} r={9.3} /><Path d="M10 8.300c0-.7.800-1.1 1.4-.7l5.3 3.7c.5.4.5 1 0 1.4l-5.3 3.7c-.600.4-1.4 0-1.4-.7z" /></>,
} satisfies Record<string, ReactElement>;

/* Filled icons */
const solid = {
  heart: <Path d="M12 20.800C5.700 16.400 2.600 12.900 2.600 9.200A5.300 5.300 0 0 1 12 5.900a5.300 5.300 0 0 1 9.400 3.300c0 3.700-3.100 7.200-9.400 11.600z" />,
  play: <Path d="M7 4.300c0-1 1.100-1.600 2-1.100l11.300 7.500c.8.500.8 1.700 0 2.200L9 20.700c-.9.600-2 0-2-1z" />,
  pause: <><Rect x={5.5} y={3.8} width={4.6} height={16.4} rx={1.5} /><Rect x={13.9} y={3.8} width={4.6} height={16.4} rx={1.5} /></>,
  star: <Path d="m12 2.500 2.900 6.200 6.800.8-5 4.700 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.700 6.800-.8z" />,
  lock: <Path d="M7 10V7.500a5 5 0 0 1 10 0V10h.5A1.500 1.500 0 0 1 19 11.500v8a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-8A1.500 1.500 0 0 1 6.500 10zm2.200 0h5.600V7.500a2.800 2.800 0 0 0-5.600 0z" />,
  crown: <Path d="m3 7 4.700 4L12 4.500l4.300 6.500L21 7l-1.800 11.500H4.800z" />,
  coin: <Path fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.600a6.400 6.400 0 1 1 0 12.800 6.400 6.400 0 0 1 0-12.800zm0 2.200L8.800 12l3.200 4.200 3.200-4.200z" />,
  prevTrack: <Path d="M5 4.500h2.400v15H5zM19 5.700v12.600c0 .9-1 1.400-1.700.9L9 13c-.7-.5-.7-1.500 0-2l8.300-6.200c.7-.5 1.700 0 1.700.9z" />,
  nextTrack: <Path d="M16.600 4.500H19v15h-2.400zM5 5.700v12.600c0 .9 1 1.400 1.700.9L15 13c.7-.5.7-1.500 0-2L6.700 4.800C6 4.300 5 4.800 5 5.700z" />,
  mic: <Path d="M12 2.500a3.700 3.700 0 0 1 3.700 3.700v5.300a3.700 3.700 0 0 1-7.400 0V6.200A3.700 3.700 0 0 1 12 2.500zM5 10.500h1.900a5.100 5.100 0 0 0 10.200 0H19a7 7 0 0 1-6 6.900v2.200h3v1.900H8v-1.900h3v-2.200a7 7 0 0 1-6-6.900z" />,
} satisfies Record<string, ReactElement>;

export type LineIcon = keyof typeof line;
export type SolidIcon = keyof typeof solid;

type Props = { name: LineIcon; size?: number; color?: string; width?: number };
export function Icon({ name, size = 22, color = colors.ink, width = 1.9 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {line[name]}
    </Svg>
  );
}

export function Solid({ name, size = 22, color = colors.ink }: { name: SolidIcon; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      {solid[name]}
    </Svg>
  );
}
