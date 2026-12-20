import { Asset } from 'expo-asset';

import { realImageUrl } from '@/lib/catalog';

/** Pictures for each series. Add one line per series in every group. */
export const covers: Record<string, number> = {
  agni: require('@/assets/covers/agni.webp'),
  rani: require('@/assets/covers/rani.webp'),
  naga: require('@/assets/covers/naga.webp'),
  level: require('@/assets/covers/level.webp'),
  monsoon: require('@/assets/covers/monsoon.webp'),
  mettu: require('@/assets/covers/mettu.webp'),
  harbour: require('@/assets/covers/harbour.webp'),
  kala: require('@/assets/covers/kala.webp'),
  sita: require('@/assets/covers/sita.webp'),
};
export const art: Record<string, number> = {
  agni: require('@/assets/art/agni.webp'),
  rani: require('@/assets/art/rani.webp'),
  naga: require('@/assets/art/naga.webp'),
  level: require('@/assets/art/level.webp'),
  monsoon: require('@/assets/art/monsoon.webp'),
  mettu: require('@/assets/art/mettu.webp'),
  harbour: require('@/assets/art/harbour.webp'),
  kala: require('@/assets/art/kala.webp'),
  sita: require('@/assets/art/sita.webp'),
};
export const titles: Record<string, number> = {
  agni: require('@/assets/titles/agni.webp'),
  rani: require('@/assets/titles/rani.webp'),
  naga: require('@/assets/titles/naga.webp'),
  level: require('@/assets/titles/level.webp'),
  monsoon: require('@/assets/titles/monsoon.webp'),
  mettu: require('@/assets/titles/mettu.webp'),
  harbour: require('@/assets/titles/harbour.webp'),
  kala: require('@/assets/titles/kala.webp'),
  sita: require('@/assets/titles/sita.webp'),
};
/**
 * A real series (a UUID id) has only whatever single cover picture it was
 * uploaded with - no bespoke "art" background or "title" logo graphic like
 * the bundled sample series. getCover/getArt fall back to that one real
 * picture; getTitle has no text-logo equivalent to fall back to, so callers
 * showing it should fall back to the series name in text instead (see
 * series/[id].tsx and Hero.tsx).
 */
export const getCover = (id: string): number | { uri: string } | undefined => covers[id] ?? (realImageUrl(id) ? { uri: realImageUrl(id) } : undefined);
/** A plain URI for the cover - what the lock-screen/notification media session needs, instead of the require() number getCover() returns for bundled sample art. */
export const coverArtworkUri = (id: string): string | undefined => {
  const cover = getCover(id);
  if (!cover) return undefined;
  return typeof cover === 'number' ? Asset.fromModule(cover).uri : cover.uri;
};
export const getArt = (id: string): number | { uri: string } | undefined => art[id] ?? (realImageUrl(id) ? { uri: realImageUrl(id) } : undefined);
export const getTitle = (id: string): number | undefined => titles[id];

export const ranks: number[] = [
  require('@/assets/ranks/1.png'),
  require('@/assets/ranks/2.png'),
  require('@/assets/ranks/3.png'),
  require('@/assets/ranks/4.png'),
  require('@/assets/ranks/5.png'),
  require('@/assets/ranks/6.png'),
  require('@/assets/ranks/7.png'),
  require('@/assets/ranks/8.png'),
  require('@/assets/ranks/9.png'),
];
