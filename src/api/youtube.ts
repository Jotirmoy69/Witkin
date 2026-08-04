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
} from "@/types";
import { YouTubeApiError } from "@/types";
import { useStudioStore } from '@/store/studioStore';

const BASE = "https://www.googleapis.com/youtube/v3";
const ENV_API_KEY = typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_YOUTUBE_DATA_API_KEY ?? '' : '';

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

function bestThumbnail(item: YouTubeSearchItem): string {
  const t = item.snippet.thumbnails;
  // Prefer the 16:9 variants (maxres 1280×720, medium 320×180) — they have no
  // letterbox bars. `high`/`standard`/`default` are 4:3 with black bars baked
  // in, which survive a square cover-crop, so they're only fallbacks.
  return (t.maxres ?? t.medium ?? t.high ?? t.standard ?? t.default)?.url ?? "";
}

function isVideoItem(
  item: YouTubeSearchItem,
): item is YouTubeSearchItem & { id: { videoId: string } } {
  return typeof item.id.videoId === "string" && item.id.videoId.length > 0;
}

async function getJson<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new YouTubeApiError(
      "network",
      "Could not reach YouTube. Check your connection.",
    );
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw new YouTubeApiError(
        "quota",
        "YouTube rejected the request. The API key may be invalid or out of quota.",
      );
    }
    throw new YouTubeApiError(
      "unknown",
      `YouTube returned an unexpected error (${response.status}).`,
    );
  }

  return (await response.json()) as T;
}

function resolveApiKey(): string {
  const local = useStudioStore.getState().profile.youtubeApiKey.trim();
  return local || ENV_API_KEY.trim();
}

function assertKey(apiKey: string): void {
  if (!apiKey) {
    throw new YouTubeApiError(
      "missingKey",
      "No YouTube API key found. Add your own key in Studio.",
    );
  }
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

export async function resolveYouTubeAudioUrl(id: string): Promise<string | null> {
  const apiKey = typeof process !== "undefined" ? process.env.EXPO_PUBLIC_RAPIDAPI_KEY?.trim() : undefined;
  const apiHost = typeof process !== "undefined" ? process.env.EXPO_PUBLIC_RAPIDAPI_HOST?.trim() : undefined;
  if (!apiKey || !apiHost) return null;

  try {
    const youtubeUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
    const endpoint = `https://${apiHost}/download/mp3?url=${encodeURIComponent(youtubeUrl)}`;
    const res = await fetch(endpoint, {
      headers: {
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": apiHost,
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { downloadUrl?: unknown };
    return typeof data.downloadUrl === "string" && data.downloadUrl.startsWith("http")
      ? data.downloadUrl
      : null;
  } catch {
    return null;
  }
}
/**
 * Build a playable Song from a pasted YouTube URL / id. Resolves title, artist
 * and duration where possible (oEmbed + videos.list), with safe fallbacks.
 */
export async function songFromYouTubeUrl(input: string): Promise<Song | null> {
  const id = parseYouTubeId(input);
  if (!id) return null;

  const song: Song = {
    id,
    title: "YouTube track",
    artist: "YouTube",
    thumbnail: thumbnailFor(id),
    duration: "",
    durationSeconds: null,
  };

  const [meta, durations] = await Promise.all([
    fetchVideoMeta(id),
    fetchDurations([id]).catch(() => new Map<string, number>()),
  ]);

  if (meta) {
    song.title = meta.title;
    song.artist = meta.author;
  }
  const seconds = durations.get(id);
  if (seconds !== undefined && seconds > 0) {
    song.durationSeconds = seconds;
    song.duration = formatDuration(seconds);
  }
  return song;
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
export async function searchVideos(
  query: string,
  signal?: AbortSignal,
): Promise<Song[]> {
  const apiKey = resolveApiKey();
  assertKey(apiKey);
  const trimmed = query.trim();
  if (!trimmed) return [];

  const searchUrl =
    `${BASE}/search?part=snippet&type=video&videoCategoryId=10` +
    `&maxResults=20&q=${encodeURIComponent(trimmed)}&key=${apiKey}`;

  let response: Response;
  try {
    response = await fetch(searchUrl, signal ? { signal } : undefined);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new YouTubeApiError(
      "network",
      "Could not reach YouTube. Check your connection.",
    );
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw new YouTubeApiError(
        "quota",
        "YouTube rejected the request. The API key may be invalid or out of quota.",
      );
    }
    throw new YouTubeApiError(
      "unknown",
      `YouTube returned an unexpected error (${response.status}).`,
    );
  }

  const data = (await response.json()) as YouTubeSearchResponse;

  const songs: Song[] = data.items.filter(isVideoItem).map((item) => ({
    id: item.id.videoId,
    title: decodeHtmlEntities(item.snippet.title),
    artist: decodeHtmlEntities(item.snippet.channelTitle),
    thumbnail: bestThumbnail(item),
    duration: "",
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
export async function fetchDurations(
  videoIds: string[],
): Promise<Map<string, number>> {
  const apiKey = resolveApiKey();
  assertKey(apiKey);
  const result = new Map<string, number>();
  if (videoIds.length === 0) return result;

  const ids = videoIds.join(",");
  const url = `${BASE}/videos?part=contentDetails&id=${encodeURIComponent(ids)}&key=${apiKey}`;
  const data = await getJson<YouTubeVideosResponse>(url);

  for (const item of data.items) {
    result.set(item.id, parseIso8601Duration(item.contentDetails.duration));
  }
  return result;
}
