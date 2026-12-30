/**
 * audioCache — downloads a song's audio into the cache directory so the native
 * player can play it from disk. Uses the fetch layer in `@/sources`.
 */

import { Directory, File, Paths } from 'expo-file-system';

import { fetchAudio, getStream, type Track } from '@/sources';
import type { Song } from '@/types';

const pending = new Map<string, Promise<string>>();

const toTrack = (song: Song): Track => ({
  source: song.source ?? 'youtube',
  id: song.id,
  title: song.title,
  artist: song.artist,
  artwork: song.thumbnail,
  duration: song.durationSeconds ?? 0,
});

/** Something the native player can open. JioSaavn links stream; YouTube audio is cached first. */
export async function resolvePlayableUri(song: Song): Promise<string> {
  if (song.localUri) return song.localUri;
  if (song.source === 'jiosaavn') return (await getStream(toTrack(song))).url;
  return cacheAudio(song);
}

export function prefetchAudio(song: Song) {
  if (song.localUri || song.source === 'jiosaavn') return;
  cacheAudio(song).catch(() => {});
}

export function cacheAudio(song: Song): Promise<string> {
  let job = pending.get(song.id);
  if (!job) {
    job = download(song).finally(() => pending.delete(song.id));
    pending.set(song.id, job);
  }
  return job;
}

async function download(song: Song): Promise<string> {
  const dir = new Directory(Paths.cache, 'audio');
  dir.create({ idempotent: true, intermediates: true });
  const done = new File(dir, `${song.id}.m4a`);
  if (done.exists) return done.uri;

  // Write to a .part file so an interrupted download is never played.
  const part = new File(dir, `${song.id}.part`);
  part.create({ overwrite: true });
  const handle = part.open();
  try {
    await fetchAudio(
      toTrack(song),
      'high',
      (chunk) => handle.writeBytes(chunk),
    );
  } catch (error) {
    handle.close();
    part.delete();
    throw error;
  }
  handle.close();
  await part.move(done);
  return done.uri;
}
