import { dropStream, getStream } from './streams';
import { SourceError, type AudioStream, type Quality, type Track } from './types';

/**
 * YouTube sometimes refuses a range request with 403. Each retry then starts a
 * new session (see `dropStream`) and uses the next size in this list.
 */
const CHUNK_SIZES = [1024, 512, 896, 256].map((kb) => kb * 1024);

/**
 * Downloads a track's audio, handing each piece to `write` in order. After a
 * refusal it gets a fresh link and carries on from the same byte.
 */
export async function fetchAudio(
  track: Track,
  quality: Quality,
  write: (chunk: Uint8Array) => void | Promise<void>,
  signal?: AbortSignal,
  /** How much of the file has arrived, from 0 to 1, when its size is known. */
  onProgress?: (fraction: number) => void,
): Promise<AudioStream> {
  let offset = 0;
  let failures = 0;
  let size = 0;

  for (;;) {
    const stream = await getStream(track, quality, signal);
    // A fresh link must point at the same file, or the pieces will not join.
    if (offset && stream.contentLength !== size) throw new SourceError(track.source, 'Audio changed mid-download');
    size = stream.contentLength ?? 0;

    const headers: Record<string, string> = stream.userAgent ? { 'User-Agent': stream.userAgent } : {};
    const ranged = track.source === 'youtube' && size > 0;
    const end = ranged ? Math.min(offset + CHUNK_SIZES[failures % CHUNK_SIZES.length], size) - 1 : 0;
    const res = await fetch(ranged ? `${stream.url}&range=${offset}-${end}` : stream.url, { headers, signal });

    if (!res.ok) {
      dropStream(track, quality);
      if (++failures > CHUNK_SIZES.length * 2) {
        throw new SourceError(track.source, `Download refused (${res.status}) after ${offset} bytes`);
      }
      continue;
    }

    const chunk = new Uint8Array(await res.arrayBuffer());
    await write(chunk);
    offset += chunk.byteLength;
    if (size > 0) onProgress?.(Math.min(1, offset / size));
    if (!ranged || offset >= size) return stream;
    if (!chunk.byteLength) throw new SourceError(track.source, 'Empty response');
  }
}
