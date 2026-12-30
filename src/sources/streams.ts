import { jiosaavn } from './jiosaavn';
import type { AudioStream, MusicSource, Quality, SourceId, Track } from './types';
import { youtube } from './youtube';

export const sources: Record<SourceId, MusicSource> = { youtube, jiosaavn };

const cache = new Map<string, AudioStream>();
const keyOf = (track: Track, quality: Quality) => `${track.source}:${track.id}:${quality}`;

/** Audio link for a track, reused until shortly before it expires. */
export async function getStream(track: Track, quality: Quality = 'high', signal?: AbortSignal) {
  const key = keyOf(track, quality);
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit;
  const stream = await sources[track.source].stream(track.id, quality, signal);
  cache.set(key, stream);
  return stream;
}

/** Forget a refused link, and the session that produced it. */
export function dropStream(track: Track, quality: Quality) {
  cache.delete(keyOf(track, quality));
  sources[track.source].reset?.();
}
