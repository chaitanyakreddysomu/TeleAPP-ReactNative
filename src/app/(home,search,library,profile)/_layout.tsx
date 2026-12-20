import { Stack } from 'expo-router';

import { colors } from '@/theme';

/** Each tab has its own stack. Pages in this folder can open inside any tab. */
export const unstable_settings = {
  anchor: 'index',
  search: { anchor: 'search' },
  library: { anchor: 'library' },
  profile: { anchor: 'profile' },
};

export default function TabStack() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }} />;
}
