/**
 * Song lookup for the UI, on top of `@/sources` (no API key).
 */

import { sources, type Track } from '@/sources';
import type { Song } from '@/types';

/** Format whole seconds into "m:ss" or "h:mm:ss". */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const total = Math.floor(totalSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}

/** Decode HTML entities the API returns in titles (e.g. &amp;, &#39;). */
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(parseInt(code, 10)),
    );
}

/**
 * Extract an 11-character YouTube video id from any common URL shape, or accept a
 * bare id. Returns null when nothing id-like is found.
 *
 * Handles: youtu.be/ID · youtube.com/watch?v=ID · /embed/ID · /shorts/ID · /live/ID
 * · music.youtube.com/watch?v=ID · extra query params · and a raw ID.
 */
export function parseYouTubeId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  // Bare id (exactly 11 url-safe chars).
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;

  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/, // watch?v=ID
    /youtu\.be\/([A-Za-z0-9_-]{11})/, // youtu.be/ID
    /\/embed\/([A-Za-z0-9_-]{11})/, // /embed/ID
    /\/shorts\/([A-Za-z0-9_-]{11})/, // /shorts/ID
    /\/live\/([A-Za-z0-9_-]{11})/, // /live/ID
  ];
  for (const re of patterns) {
    const m = re.exec(value);
    if (m) return m[1];
  }
  return null;
}

/** Square thumbnail URL for a video id. */
export function thumbnailFor(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/**
 * Resolve a video's title + author via YouTube's public oEmbed endpoint — no API
 * key or quota required. Returns null on any failure (the caller falls back to a
 * generic title).
 */
export async function fetchVideoMeta(
  id: string,
): Promise<{ title: string; author: string } | null> {
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${id}`,
    )}&format=json`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string };
    return {
      title: decodeHtmlEntities(data.title ?? "YouTube track"),
      author: decodeHtmlEntities(data.author_name ?? "YouTube"),
    };
  } catch {
    return null;
  }
}

/** Build a playable Song from a pasted YouTube URL or id. */
export async function songFromYouTubeUrl(input: string): Promise<Song | null> {
  const id = parseYouTubeId(input);
  if (!id) return null;
  const meta = await fetchVideoMeta(id);
  return {
    id,
    title: meta?.title ?? 'YouTube track',
    artist: meta?.author ?? 'YouTube',
    thumbnail: thumbnailFor(id),
    duration: '',
    durationSeconds: null,
  };
}

export function toSong(track: Track): Song {
  return {
    id: track.id,
    source: track.source,
    title: track.title,
    artist: track.artist,
    thumbnail: track.artwork,
    duration: track.duration ? formatDuration(track.duration) : '',
    durationSeconds: track.duration || null,
  };
}

/** YouTube Music matches first, then JioSaavn. Fails only if both do. */
export async function searchVideos(query: string, signal?: AbortSignal): Promise<Song[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const [yt, saavn] = await Promise.allSettled([
    sources.youtube.search(trimmed, signal),
    sources.jiosaavn.search(trimmed, signal),
  ]);
  if (yt.status === 'rejected' && saavn.status === 'rejected') throw yt.reason;
  return [
    ...(yt.status === 'fulfilled' ? yt.value.slice(0, 20) : []),
    ...(saavn.status === 'fulfilled' ? saavn.value.slice(0, 8) : []),
  ].map(toSong);
}
