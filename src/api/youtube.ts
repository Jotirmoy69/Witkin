/**
 * YouTube Data API v3 client.
 *
 * - searchVideos: music-category search, mapped to Song[].
 * - fetchDurations: ONE batched videos.list call resolves durations for every
 *   result id, then merges them back in.
 *
 * The API key is read from EXPO_PUBLIC_YOUTUBE_DATA_API_KEY. Expo only inlines
 * env vars prefixed with EXPO_PUBLIC_ into the client bundle.
 */

import type {
  Song,
  YouTubeSearchItem,
  YouTubeSearchResponse,
  YouTubeVideosResponse,
} from '@/types';
import { YouTubeApiError } from '@/types';

const BASE = 'https://www.googleapis.com/youtube/v3';
const API_KEY = process.env.EXPO_PUBLIC_YOUTUBE_DATA_API_KEY ?? '';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** Parse an ISO-8601 duration ("PT3M45S", "PT1H2M", "PT48S") into seconds. */
export function parseIso8601Duration(iso: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!match) return 0;
  const hours = match[1] ? parseInt(match[1], 10) : 0;
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const seconds = match[3] ? parseInt(match[3], 10) : 0;
  return hours * 3600 + minutes * 60 + seconds;
}

/** Format whole seconds into "m:ss" or "h:mm:ss". */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const total = Math.floor(totalSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** Decode HTML entities the API returns in titles (e.g. &amp;, &#39;). */
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(parseInt(code, 10)));
}

function bestThumbnail(item: YouTubeSearchItem): string {
  const t = item.snippet.thumbnails;
  return (t.high ?? t.medium ?? t.standard ?? t.default)?.url ?? '';
}

function isVideoItem(item: YouTubeSearchItem): item is YouTubeSearchItem & { id: { videoId: string } } {
  return typeof item.id.videoId === 'string' && item.id.videoId.length > 0;
}

async function getJson<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new YouTubeApiError('network', 'Could not reach YouTube. Check your connection.');
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw new YouTubeApiError(
        'quota',
        'YouTube rejected the request. The API key may be invalid or out of quota.',
      );
    }
    throw new YouTubeApiError('unknown', `YouTube returned an unexpected error (${response.status}).`);
  }

  return (await response.json()) as T;
}

function assertKey(): void {
  if (!API_KEY) {
    throw new YouTubeApiError(
      'missingKey',
      'No YouTube API key found. Set EXPO_PUBLIC_YOUTUBE_DATA_API_KEY in .env.',
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Search music videos (videoCategoryId=10). Returns Song[] with durations
 * already resolved via a single batched videos.list call.
 *
 * @param query   user query
 * @param signal  optional AbortSignal to cancel a stale request
 */
export async function searchVideos(query: string, signal?: AbortSignal): Promise<Song[]> {
  assertKey();
  const trimmed = query.trim();
  if (!trimmed) return [];

  const searchUrl =
    `${BASE}/search?part=snippet&type=video&videoCategoryId=10` +
    `&maxResults=20&q=${encodeURIComponent(trimmed)}&key=${API_KEY}`;

  let response: Response;
  try {
    response = await fetch(searchUrl, signal ? { signal } : undefined);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new YouTubeApiError('network', 'Could not reach YouTube. Check your connection.');
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw new YouTubeApiError(
        'quota',
        'YouTube rejected the request. The API key may be invalid or out of quota.',
      );
    }
    throw new YouTubeApiError('unknown', `YouTube returned an unexpected error (${response.status}).`);
  }

  const data = (await response.json()) as YouTubeSearchResponse;

  const songs: Song[] = data.items.filter(isVideoItem).map((item) => ({
    id: item.id.videoId,
    title: decodeHtmlEntities(item.snippet.title),
    artist: decodeHtmlEntities(item.snippet.channelTitle),
    thumbnail: bestThumbnail(item),
    duration: '',
    durationSeconds: null,
  }));

  if (songs.length === 0) return [];

  // Batch-resolve durations; never let a duration failure sink the results.
  try {
    const durations = await fetchDurations(songs.map((s) => s.id));
    return songs.map((s) => {
      const seconds = durations.get(s.id);
      return seconds === undefined
        ? s
        : { ...s, durationSeconds: seconds, duration: formatDuration(seconds) };
    });
  } catch {
    return songs;
  }
}

/**
 * Resolve durations for many video ids in a single videos.list request.
 * Returns a Map of id -> seconds.
 */
export async function fetchDurations(videoIds: string[]): Promise<Map<string, number>> {
  assertKey();
  const result = new Map<string, number>();
  if (videoIds.length === 0) return result;

  const ids = videoIds.join(',');
  const url = `${BASE}/videos?part=contentDetails&id=${encodeURIComponent(ids)}&key=${API_KEY}`;
  const data = await getJson<YouTubeVideosResponse>(url);

  for (const item of data.items) {
    result.set(item.id, parseIso8601Duration(item.contentDetails.duration));
  }
  return result;
}
