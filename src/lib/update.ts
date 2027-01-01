import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

import { openSheet, toast } from './store';

/*
 * The app isn't on the Play Store, so "update" means: compare the installed
 * version against the latest GitHub release, and if newer, open a sheet to
 * download its APK (with progress) and hand it to Android's own installer.
 */

const REPO = 'chaitanyakreddysomu/TeleAPP-ReactNative';

type Release = { tag_name: string; assets?: { name: string; browser_download_url: string }[] };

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
    if (!apk) {
      toast('Update found, but no installable file was attached to it');
      return;
    }
    openSheet({ type: 'update', version: `v${latest.join('.')}`, url: apk.browser_download_url });
  } catch {
    toast('Could not check for updates - try again later');
  }
}

/** Downloads the APK into the app's cache, reporting progress from 0 to 1. */
export async function downloadApk(url: string, onProgress: (fraction: number) => void) {
  if (!FileSystem.cacheDirectory) throw new Error('No cache directory available');
  const fileUri = `${FileSystem.cacheDirectory}update.apk`;
  // A previous failed/cancelled attempt can leave a stale (partial or corrupt)
  // file at this fixed path - remove it so a fresh download can't be mistaken
  // for one that already finished.
  await FileSystem.deleteAsync(fileUri, { idempotent: true });

  const task = FileSystem.createDownloadResumable(url, fileUri, {}, ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
    if (totalBytesExpectedToWrite > 0) onProgress(totalBytesWritten / totalBytesExpectedToWrite);
  });

  const result = await Promise.race([
    task.downloadAsync(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Download timed out')), 120000)),
  ]).catch(async (err) => {
    await FileSystem.deleteAsync(fileUri, { idempotent: true });
    throw err;
  });
  if (!result) throw new Error('Download did not complete');
  if (result.status < 200 || result.status >= 300) {
    await FileSystem.deleteAsync(fileUri, { idempotent: true });
    throw new Error(`Download failed (HTTP ${result.status})`);
  }

  // GitHub's asset redirect can occasionally resolve to a small HTML/JSON
  // error body instead of the APK while still reporting 200 - catch that
  // before handing a bad file to the installer.
  const info = await FileSystem.getInfoAsync(fileUri);
  if (!info.exists || (info.size ?? 0) < 1_000_000) {
    await FileSystem.deleteAsync(fileUri, { idempotent: true });
    throw new Error('Downloaded file looks incomplete');
  }

  return result.uri;
}

/** Hands the downloaded APK to Android's package installer. */
export async function installApk(fileUri: string) {
  const contentUri = await FileSystem.getContentUriAsync(fileUri);
  // expo-intent-launcher's ActivityAction enum only covers Settings screens, not
  // generic intents - startActivityAsync also takes a plain action string though.
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION - the installer needs this to read our content:// URI.
    type: 'application/vnd.android.package-archive',
  });
}
