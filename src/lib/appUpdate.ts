/**
 * appUpdate - finds a newer APK on GitHub Releases, downloads it and hands it to
 * Android's installer. The release workflow names each APK `witkin-<build>.apk`.
 */

import * as Application from 'expo-application';
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';

const LATEST_RELEASE =
  process.env.EXPO_PUBLIC_UPDATE_URL ?? 'https://api.github.com/repos/Jotirmoy69/Witkin/releases/latest';

export interface Update {
  version: string;
  build: number;
  url: string;
}

export const installedVersion = () =>
  `${Application.nativeApplicationVersion ?? '?'} (build ${Application.nativeBuildVersion ?? '?'})`;

/** The newest release if it is newer than this install, otherwise null. */
export async function findUpdate(): Promise<Update | null> {
  const res = await fetch(LATEST_RELEASE, { headers: { Accept: 'application/vnd.github+json' } });
  if (res.status === 404) return null; // Nothing released yet.
  if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
  const release = await res.json();
  for (const asset of release.assets ?? []) {
    const build = Number(/^witkin-(\d+)\.apk$/.exec(asset.name)?.[1]);
    if (build > Number(Application.nativeBuildVersion)) {
      return { build, version: String(release.tag_name).replace(/^v/, ''), url: asset.browser_download_url };
    }
  }
  return null;
}

/** Download the APK, unless this build is already on disk. */
export async function downloadUpdate(update: Update, onProgress: (fraction: number) => void): Promise<File> {
  const dir = new Directory(Paths.cache, 'updates');
  const apk = new File(dir, `witkin-${update.build}.apk`);
  if (apk.exists) return apk;
  // Drop older downloads, then fetch to a .part file so half a download is never installed.
  if (dir.exists) dir.delete();
  dir.create({ intermediates: true });
  const part = new File(dir, 'update.part');
  await File.downloadFileAsync(update.url, part, {
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (totalBytes > 0) onProgress(bytesWritten / totalBytes);
    },
  });
  await part.move(apk);
  return apk;
}

/** Open Android's installer. The user confirms there; apps cannot install silently. */
export async function installApk(apk: File) {
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: new File(apk.uri).contentUri,
    type: 'application/vnd.android.package-archive',
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
  });
}
