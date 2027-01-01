/**
 * appUpdate for the Windows app - its own process finds, downloads and installs a
 * newer release; see `desktop/updater.js`, and `appUpdate.ts` for how releases are named.
 */

import { desktop, isDesktop } from '@/desktop/bridge';
import type { Update } from '@/lib/appUpdate';

const PAGES = 'https://github.com/Jotirmoy69/Witkin/releases/tag';

export const updatesAvailable = isDesktop;
export const updatesItself = isDesktop;

export const installedVersion = () => desktop?.version ?? '?';

export async function findUpdate(): Promise<Update | null> {
  const version = await desktop?.findUpdate();
  if (!version) return null;
  // The version is the digits of the build number: 1.3.2 is build 132.
  const build = Number(version.replaceAll('.', ''));
  const page = `${PAGES}/v1.0.${build - 100}`;
  return { build, version, url: page, page };
}

export async function downloadUpdate(_update: Update, onProgress: (fraction: number) => void) {
  await desktop?.downloadUpdate(onProgress);
}

export async function restartToUpdate() {
  await desktop?.installUpdate();
}

export async function openReleasePage(): Promise<never> {
  throw new Error('The Windows app updates itself');
}

export async function installApk(): Promise<never> {
  throw new Error('Only Android installs an APK');
}
