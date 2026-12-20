import { router, type Href } from 'expo-router';

import type { ListKey } from '@/data/series';

import { closePlayer, closeSheet, useUi, type LibraryTab } from './store';

/* These pages exist inside every tab, so they open on top of the tab you are in. */
const push = (to: string) => {
  closePlayer();
  closeSheet();
  router.push(to as Href);
};
export const openSeries = (id: string) => push(`/series/${id}`);
export const openList = (key: ListKey) => push(`/list/${key}`);
export const openCoins = () => push('/coins');
export const openDownloads = () => push('/downloads');
export const openRefer = () => push('/refer');
export const openLinked = () => push('/linked');

export const openLibrary = (tab: LibraryTab) => {
  useUi.setState({ libraryTab: tab });
  router.navigate('/library' as Href);
};
export const goHome = () => router.navigate('/' as Href);
export const goBack = () => (router.canGoBack() ? router.back() : goHome());
