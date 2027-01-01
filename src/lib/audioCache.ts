/**
 * audioCache — downloads a song's audio into the cache directory so the native
 * player can play it from disk. Uses the fetch layer in `@/sources`.
 */

import { Directory, File, Paths } from 'expo-file-system';

import { localUriOf } from '@/lib/localSong';
import { savedUri } from '@/lib/savedUri';
import { fetchAudio, getStream, type Quality, type Track } from '@/sources';
import { useStudioStore } from '@/store/studioStore';
import type { Song } from '@/types';

const pending = new Map<string, Promise<string>>();
// Who wants to hear how far a fetch has got; one may already be running when they ask.
const watchers = new Map<string, (fraction: number) => void>();

const toTrack = (song: Song): Track => ({
  // Files on the phone are never fetched.
  source: song.source === 'jiosaavn' ? 'jiosaavn' : 'youtube',
  id: song.id,
  title: song.title,
  artist: song.artist,
  artwork: song.thumbnail,
  duration: song.durationSeconds ?? 0,
});

const streamQuality = () => useStudioStore.getState().settings.streamQuality;

/**
 * Each quality is cached in its own file, so a download is never given a copy of
 * another quality. High keeps the plain name; YouTube has nothing between its
 * low and high formats, so medium shares it.
 */
function cacheName(song: Song, quality: Quality) {
  const isHigh = quality === 'high' || (quality === 'medium' && song.source !== 'jiosaavn');
  return isHigh ? song.id : `${song.id}.${quality}`;
}

function audioDir() {
  const dir = new Directory(Paths.cache, 'audio');
  dir.create({ idempotent: true, intermediates: true });
  return dir;
}

/** The source's own link for a song at the given quality. */
export async function streamUrl(song: Song, quality: Quality): Promise<string> {
  return (await getStream(toTrack(song), quality)).url;
}

/** Something the native player can open. JioSaavn links stream; YouTube audio is cached first. */
export async function resolvePlayableUri(song: Song): Promise<string> {
  if (song.source === 'local') return localUriOf(song);
  if (song.localUri) return savedUri(song.localUri);
  if (song.source === 'jiosaavn') return streamUrl(song, streamQuality());
  // A better copy already on the phone costs no data.
  const best = new File(audioDir(), `${song.id}.m4a`);
  return best.exists ? best.uri : cacheAudio(song);
}

export function prefetchAudio(song: Song) {
  if (song.localUri || song.source === 'jiosaavn' || song.source === 'local') return;
  resolvePlayableUri(song).catch(() => {});
}

export function cacheAudio(
  song: Song,
  quality: Quality = streamQuality(),
  onProgress?: (fraction: number) => void,
): Promise<string> {
  const name = cacheName(song, quality);
  if (onProgress) watchers.set(name, onProgress);
  let job = pending.get(name);
  if (!job) {
    job = download(song, quality, name).finally(() => {
      pending.delete(name);
      watchers.delete(name);
    });
    pending.set(name, job);
  }
  return job;
}

async function download(song: Song, quality: Quality, name: string): Promise<string> {
  const dir = audioDir();
  const done = new File(dir, `${name}.m4a`);
  if (done.exists) return done.uri;

  // Write to a .part file so an interrupted download is never played.
  const part = new File(dir, `${name}.part`);
  part.create({ overwrite: true });
  const handle = part.open();
  try {
    await fetchAudio(toTrack(song), quality, (chunk) => handle.writeBytes(chunk), undefined, (fraction) => watchers.get(name)?.(fraction));
  } catch (error) {
    handle.close();
    part.delete();
    throw error;
  }
  handle.close();
  await part.move(done);
  return done.uri;
}
