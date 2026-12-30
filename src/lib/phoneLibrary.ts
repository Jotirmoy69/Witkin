/**
 * phoneLibrary — copies a downloaded song into the phone's shared Music folder
 * (Music/Witkin), so other music players can find it. Android only: iOS does not
 * let an app add songs to the Music library.
 */

import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Song } from '@/types';

export const PHONE_ALBUM = 'Witkin';

/** What other players will show. Only characters that survive a file URI are kept. */
export function phoneFileName(song: Song): string {
  const name = `${song.title} - ${song.artist}`
    .replace(/[^\p{L}\p{M}\p{N} ._()-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return `${name || song.id}.m4a`;
}

/** Returns false when the song could not be added; the in-app copy is unaffected. */
export async function addToPhoneLibrary(song: Song, source: File): Promise<boolean> {
  // An app built before this feature has no media library; loading it would raise.
  if (Platform.OS !== 'android' || !requireOptionalNativeModule('ExpoMediaLibraryNext')) return false;
  const directory = new Directory(Paths.cache, 'export');
  const named = new File(directory, phoneFileName(song));
  try {
    const { Album, requestPermissionsAsync } = await import('expo-media-library');
    // Android 10+ lets an app add its own files without asking.
    if (Number(Platform.Version) < 29 && !(await requestPermissionsAsync(true)).granted) return false;

    directory.create({ idempotent: true, intermediates: true });
    if (named.exists) named.delete();
    await source.copy(named);
    await Album.create(PHONE_ALBUM, [named.uri]);
    return true;
  } catch (error) {
    console.warn('Could not add to the phone library', error);
    return false;
  } finally {
    if (named.exists) named.delete();
  }
}
