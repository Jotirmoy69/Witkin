/**
 * appUpdate - finds a newer release on GitHub. On Android it downloads the APK and
 * hands it to the installer. An iPhone app cannot install anything, so there the
 * release page is opened instead.
 *
 * It reads the release web page, not GitHub's API: the API turns a connection
 * away after 60 requests an hour, which shared Wi-Fi and mobile data reach.
 * The release workflow tags each release `v1.0.<run>` and names its APK
 * `witkin-<100 + run>.apk` (and `.ipa`); change both places together. The tag only counts
 * releases: the version people see is the digits of the build number.
 */

import * as Application from 'expo-application';
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

const RELEASES = 'https://github.com/Jotirmoy69/Witkin/releases';

export interface Update {
  version: string;
  build: number;
  /** The file to install. */
  url: string;
  /** The release's web page. */
  page: string;
}

/** False where a release cannot replace the app, such as a browser. */
export const updatesAvailable = true;

/** Only the Windows app downloads a release by itself; see `appUpdate.web.ts`. */
export const updatesItself: boolean = false;

export async function restartToUpdate(): Promise<void> {
  throw new Error('Only the Windows app restarts to update');
}

export const installedVersion = () =>
  `${Application.nativeApplicationVersion ?? '?'} (build ${Application.nativeBuildVersion ?? '?'})`;

/** The newest release if it is newer than this install, otherwise null. */
export async function findUpdate(): Promise<Update | null> {
  // "latest" redirects to the page of the newest release, which names its tag.
  const res = await fetch(`${RELEASES}/latest`, { method: 'HEAD', cache: 'no-store' });
  if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
  const run = Number(/\/releases\/tag\/v1\.0\.(\d+)$/.exec(res.url)?.[1]);
  const build = 100 + run;
  if (!(build > Number(Application.nativeBuildVersion))) return null; // Also when nothing is released yet.
  const version = `${Math.floor(build / 100)}.${Math.floor(build / 10) % 10}.${build % 10}`;
  const ios = Platform.OS === 'ios';
  const url = `${RELEASES}/download/v1.0.${run}/witkin-${build}.${ios ? 'ipa' : 'apk'}`;
  // The IPA joins a release well after the APK, or never when its build fails.
  if (ios) {
    const file = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (file.status === 404) return null;
    if (!file.ok) throw new Error(`GitHub returned ${file.status}`);
  }
  return { build, version, url, page: `${RELEASES}/tag/v1.0.${run}` };
}

/** Open the release page in the browser, to download the IPA from. */
export const openReleasePage = (update: Update) => Linking.openURL(update.page);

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
