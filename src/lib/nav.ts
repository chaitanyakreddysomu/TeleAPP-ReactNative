import { router, type Href } from 'expo-router';

import type { ListKey } from '@/data/series';

import { closePlayer, closeSheet, useUi, type LibraryTab } from './store';
import { checkForUpdate } from './update';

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
export const openProfile = () => push('/profile');

export const openLibrary = (tab: LibraryTab) => {
  useUi.setState({ libraryTab: tab });
  router.navigate('/library' as Href);
};
export const goHome = () => router.navigate('/' as Href);
export const goBack = () => (router.canGoBack() ? router.back() : goHome());

// Runs the "on tap" action from a push notification's data payload - same
// action names the admin dashboard's notification sender uses (see
// admin-send-notification.js's PAGE_ACTIONS), shared by both the
// background/cold-start tap handler (push.ts) and the foreground local
// notification tap handler (notifications.ts).
export function runNotificationAction(data?: Record<string, unknown> | null) {
  switch (data?.action) {
    case 'series': {
      const seriesId = data.seriesId;
      if (typeof seriesId === 'string') openSeries(seriesId);
      break;
    }
    case 'refer':
      openRefer();
      break;
    case 'coins':
      openCoins();
      break;
    case 'linked':
      openLinked();
      break;
    case 'profile':
      openProfile();
      break;
    case 'update':
      void checkForUpdate();
      break;
    default:
      break;
  }
}
