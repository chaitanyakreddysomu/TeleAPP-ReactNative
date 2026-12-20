import Constants from 'expo-constants';
import { Linking } from 'react-native';

import { toast } from './store';

/*
 * The app isn't on the Play Store, so "update" means: compare the installed
 * version against the latest GitHub release, and if newer, open its APK so
 * Android's own downloader/installer takes over.
 */

const REPO = 'chaitanyakreddysomu/TeleAPP-ReactNative';

type Release = { tag_name: string; html_url: string; assets?: { name: string; browser_download_url: string }[] };

const parseVersion = (v: string) => v.replace(/^v/, '').split('.').map((n) => Number(n) || 0);

/** True when `a` is a newer version than `b` (e.g. [1, 0, 10] > [1, 0, 9]). */
function isNewer(a: number[], b: number[]) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

export function currentVersion() {
  return Constants.expoConfig?.version ?? '1.0.0';
}

export async function checkForUpdate() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
    if (!res.ok) throw new Error('release lookup failed');
    const release: Release = await res.json();
    const latest = parseVersion(release.tag_name);
    const current = parseVersion(currentVersion());
    if (!isNewer(latest, current)) {
      toast(`You're on the latest version (v${current.join('.')})`);
      return;
    }
    const apk = release.assets?.find((a) => a.name.endsWith('.apk'));
    toast(`Update v${latest.join('.')} available - downloading…`);
    await Linking.openURL(apk?.browser_download_url ?? release.html_url);
  } catch {
    toast('Could not check for updates - try again later');
  }
}
