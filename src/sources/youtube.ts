/**
 * YouTube without an API key: YouTube Music's internal API for search, and the
 * VISIONOS client of the internal player API for direct audio links.
 * Unofficial; when playback breaks, check the client versions below first.
 */
import { SourceError, type AudioStream, type MusicSource, type Quality, type Track } from './types';

const VISION_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const VISION_CLIENT = {
  clientName: 'VISIONOS',
  clientVersion: '1.02',
  deviceMake: 'Apple',
  deviceModel: 'RealityDevice17,1',
  osName: 'visionOS',
  osVersion: '26.5.23O471',
  hl: 'en',
  gl: 'US',
  userAgent: VISION_UA,
};
/** YouTube Music search filter for "Songs". */
const SONGS_FILTER = 'EgWKAQIIAWoKEAkQBRAKEAMQBA==';

/** YouTube refuses searches from a connection that sent too many. Then they pause, instead of asking on and on. */
const REST_MS = 60_000;
let restUntil = 0;

export async function post(url: string, body: object, headers: Record<string, string>, signal?: AbortSignal): Promise<any> {
  const searching = url.includes('/v1/search');
  if (searching && Date.now() < restUntil) throw new SourceError('youtube', 'YouTube search is resting');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
    // React Native keeps YouTube's cookies otherwise, and stale ones get the app
    // answered with "Sign in to confirm you're not a bot".
    credentials: 'omit',
  });
  if (searching && (res.status === 403 || res.status === 429)) restUntil = Date.now() + REST_MS;
  if (!res.ok) throw new SourceError('youtube', `YouTube returned ${res.status}`);
  return res.json();
}

export function findAll(node: any, key: string, out: any[] = []): any[] {
  if (Array.isArray(node)) node.forEach((n) => findAll(n, key, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === key) out.push(v);
      else findAll(v, key, out);
    }
  }
  return out;
}

export const seconds = (text: string) => text.split(':').reduce((total, part) => total * 60 + Number(part), 0);

function toTrack(item: any): Track | null {
  const id: string | undefined = item.playlistItemData?.videoId;
  const columns: any[][] = (item.flexColumns ?? []).map(
    (c: any) => c.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [],
  );
  const title: string | undefined = columns[0]?.[0]?.text;
  if (!id || !title) return null;

  // Second column reads "Artist & Artist • Album • 3:45".
  const groups = (columns[1] ?? [])
    .map((r: any) => r.text as string)
    .join('')
    .split(' • ');
  const last = groups[groups.length - 1] ?? '';
  const hasDuration = /^(\d+:)?\d+:\d\d$/.test(last);
  const thumbs = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ?? [];

  return {
    source: 'youtube',
    id,
    title,
    artist: groups[0] ?? '',
    album: groups.length > 2 ? groups[1] : undefined,
    artwork: String(thumbs[thumbs.length - 1]?.url ?? '').replace(/=w\d+-h\d+/, '=w544-h544'),
    duration: hasDuration ? seconds(last) : 0,
  };
}

let visitor: Promise<string> | null = null;

function visitorData(): Promise<string> {
  visitor ??= post(
    'https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false',
    { context: { client: VISION_CLIENT } },
    { 'User-Agent': VISION_UA },
  )
    .then((r) => r.responseContext.visitorData as string)
    .catch((error) => {
      visitor = null;
      throw error;
    });
  return visitor;
}

async function resolve(videoId: string, quality: Quality, signal?: AbortSignal): Promise<AudioStream> {
  const id = await visitorData();
  const data = await post(
    'https://www.youtube.com/youtubei/v1/player?prettyPrint=false',
    {
      context: { client: { ...VISION_CLIENT, visitorData: id } },
      videoId,
      contentCheckOk: true,
      racyCheckOk: true,
    },
    {
      'User-Agent': VISION_UA,
      'X-Youtube-Client-Name': '101',
      'X-Youtube-Client-Version': VISION_CLIENT.clientVersion,
      'X-Goog-Visitor-Id': id,
    },
    signal,
  );

  // AAC (mp4) only: it plays on both Android and iOS.
  const formats = (data.streamingData?.adaptiveFormats ?? [])
    .filter((f: any) => f.url && f.mimeType?.startsWith('audio/mp4'))
    .sort((a: any, b: any) => a.bitrate - b.bitrate);
  if (!formats.length) {
    visitor = null;
    const status = data.playabilityStatus ?? {};
    throw new SourceError('youtube', status.reason ?? `No audio available (${status.status ?? 'unknown'})`);
  }

  const format = quality === 'low' ? formats[0] : formats[formats.length - 1];
  const expire = Number(/[?&]expire=(\d+)/.exec(format.url)?.[1]);
  return {
    url: format.url,
    mimeType: 'audio/mp4',
    bitrate: Math.round(format.bitrate / 1000),
    contentLength: Number(format.contentLength) || undefined,
    userAgent: VISION_UA,
    // Refresh six minutes early, as Youtify does.
    expiresAt: expire ? (expire - 360) * 1000 : Date.now() + 5 * 3600_000,
  };
}

/** A refused request often works with a new session, so try once more. */
const resolveWithRetry: typeof resolve = (videoId, quality, signal) =>
  resolve(videoId, quality, signal).catch(() => {
    visitor = null;
    return resolve(videoId, quality, signal);
  });

/**
 * Ordinary YouTube's search. The importer turns to it when YouTube Music refuses
 * or has no match; the results play like any other YouTube song.
 */
export async function searchVideoSite(query: string, signal?: AbortSignal): Promise<Track[]> {
  const data = await post(
    'https://www.youtube.com/youtubei/v1/search?prettyPrint=false',
    { context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en', gl: 'US' } }, query },
    { Origin: 'https://www.youtube.com' },
    signal,
  );
  return findAll(data, 'videoRenderer').flatMap((video: any): Track[] => {
    const title: string | undefined = video.title?.runs?.[0]?.text;
    const length: string = video.lengthText?.simpleText ?? '';
    // Live streams have no length.
    if (!video.videoId || !title || !length) return [];
    return [
      {
        source: 'youtube',
        id: video.videoId,
        title,
        artist: String(video.ownerText?.runs?.[0]?.text ?? '').replace(/ - Topic$/, ''),
        artwork: `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`,
        duration: seconds(length),
      },
    ];
  });
}

export const youtube: MusicSource = {
  id: 'youtube',

  async search(query, signal) {
    const data = await post(
      'https://music.youtube.com/youtubei/v1/search?prettyPrint=false',
      {
        context: {
          client: {
            clientName: 'WEB_REMIX',
            clientVersion: `1.${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.01.00`,
            hl: 'en',
            gl: 'US',
          },
        },
        query,
        params: SONGS_FILTER,
      },
      { Origin: 'https://music.youtube.com' },
      signal,
    );
    return findAll(data, 'musicResponsiveListItemRenderer')
      .map(toTrack)
      .filter((t): t is Track => t !== null);
  },

  stream: resolveWithRetry,

  // YouTube can turn a session bad: its links then stop after the first 1 MB.
  reset() {
    visitor = null;
  },
};
