/**
 * localMusic — reads the audio files already on the phone. Android only.
 */

import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import { toLocalSongs, type AudioFile } from '@/lib/localSong';
import { phoneFileName, PHONE_ALBUM } from '@/lib/phoneLibrary';
import { DOWNLOADED_PLAYLIST_ID, useLibraryStore } from '@/store/libraryStore';
import type { Song } from '@/types';

export type LocalMusic =
  /** `blocked` means Android will not ask again; only the settings can change it. */
  | { status: 'denied'; blocked: boolean }
  /** `outdated`: this install was built without the media library. */
  | { status: 'unsupported' | 'outdated' | 'error' }
  | { status: 'ready'; songs: Song[] };

/** With `ask` off, the permission is only checked, never asked for. */
export async function loadLocalMusic(ask: boolean): Promise<LocalMusic> {
  if (Platform.OS !== 'android') return { status: 'unsupported' };
  // An app built before this feature has no media library; loading it would raise.
  if (!requireOptionalNativeModule('ExpoMediaLibraryNext')) return { status: 'outdated' };
  try {
    const library = await import('expo-media-library');
    const { Album, Asset, AssetField, MediaType, Query } = library;
    let permission = await library.getPermissionsAsync(false, ['audio']);
    if (!permission.granted && permission.canAskAgain && ask) {
      permission = await library.requestPermissionsAsync(false, ['audio']);
    }
    if (!permission.granted) return { status: 'denied', blocked: !permission.canAskAgain };

    const query = () => new Query().eq(AssetField.MEDIA_TYPE, MediaType.AUDIO);
    let files: AudioFile[] = await query().exeForMetadata();

    // Before Android 10 the list comes without lengths; ask file by file.
    if (Number(Platform.Version) < 29) {
      const timed: AudioFile[] = [];
      for (let i = 0; i < files.length; i += 20) {
        timed.push(
          ...(await Promise.all(
            files.slice(i, i + 20).map(async (file) => ({
              id: file.id,
              filename: file.filename,
              duration: await new Asset(file.id).getDuration().catch(() => null),
            })),
          )),
        );
      }
      files = timed;
    }

    // Which files are the app's own copies, named the other way round. Not vital.
    let ownCopies = new Set<string>();
    try {
      const album = await Album.get(PHONE_ALBUM);
      if (album) ownCopies = new Set((await query().album(album).exeForMetadata()).map((file) => file.id));
    } catch (error) {
      console.warn('Could not read the app music folder', error);
    }

    const downloaded = useLibraryStore.getState().playlists.find((p) => p.id === DOWNLOADED_PLAYLIST_ID);
    return { status: 'ready', songs: toLocalSongs(files, (downloaded?.songs ?? []).map(phoneFileName), ownCopies) };
  } catch (error) {
    console.warn('Could not read the music on this phone', error);
    return { status: 'error' };
  }
}
