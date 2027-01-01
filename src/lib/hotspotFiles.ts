/**
 * What the hotspot jam needs from the phone: the socket library, this phone's
 * address, and reading and writing song files.
 */

import { Buffer } from 'buffer';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { NativeModules } from 'react-native';

import type { Net } from '@/lib/hotspot';
import { cacheAudio } from '@/lib/audioCache';
import { localUriOf } from '@/lib/localSong';
import { useDownloadStore } from '@/store/downloadStore';
import type { Song } from '@/types';

/** Loaded only when used, so an older build without the library still opens. */
export function hotspotNet(): Net | null {
  if (!NativeModules.TcpSockets) return null;
  // The library replaces its exports, so there is no `default`.
  return require('react-native-tcp-socket') as Net;
}

export async function ownAddress(): Promise<string> {
  const network = require('expo-network') as typeof import('expo-network');
  return network.getIpAddressAsync().catch(() => '');
}

/** The file on this phone that holds a song: a download, the phone's own, or one already played. */
async function fileOf(song: Song): Promise<File | null> {
  if (song.source === 'local') return new File(localUriOf(song));
  const saved = useDownloadStore.getState().records[song.id]?.uri ?? song.localUri;
  if (saved) return new File(saved);
  const cached = ['', '.medium', '.low']
    .map((quality) => new File(Paths.cache, 'audio', `${song.id}${quality}.m4a`))
    .find((file) => file.exists);
  if (cached) return cached;
  // Still being fetched for this phone, or there is mobile data after all.
  return song.source === 'jiosaavn' ? null : new File(await cacheAudio(song));
}

export async function readSong(queue: Song[], id: string, offset: number, length: number) {
  const song = queue.find((s) => s.id === id);
  const file = song && (await fileOf(song));
  if (!file) return null;
  const handle = file.open(FileMode.ReadOnly);
  try {
    const size = handle.size ?? 0;
    if (!size) return null;
    handle.offset = offset;
    const bytes = handle.readBytes(Math.min(length, size - offset));
    return { size, data: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64') };
  } finally {
    handle.close();
  }
}

/** Where the host's songs are put. Emptied at the start of each jam. */
export function incomingSongs() {
  const dir = new Directory(Paths.cache, 'jam');
  if (dir.exists) dir.delete();
  dir.create({ intermediates: true });
  let count = 0;
  return () => {
    const file = new File(dir, `${++count}.m4a`);
    file.create({ overwrite: true });
    const handle = file.open();
    return {
      write: (base64: string) => handle.writeBytes(Buffer.from(base64, 'base64')),
      done: () => {
        handle.close();
        return file.uri;
      },
    };
  };
}
