/**
 * Read a public Spotify or YouTube playlist from its link, without an account or
 * API key. Spotify only gives the song names, so each one is then matched on
 * YouTube Music, JioSaavn or YouTube. Unofficial; any of them can change its pages.
 */
import type { MissingSong } from '@/types';

import { jiosaavn } from './jiosaavn';
import type { Track } from './types';
import { searchVideoSite, youtube } from './youtube';

export type ImportKind = 'spotify' | 'youtube';

export interface ImportedPlaylist {
  name: string;
  tracks: Track[];
  /** Songs in the playlist, including any that had no match. */
  total: number;
  /** The site cut the list short. */
  truncated: boolean;
  /** YouTube stopped answering searches, so some songs came from JioSaavn only or are missing. */
  youtubeBlocked?: boolean;
  /** Songs that could not be found anywhere. */
  missing?: MissingSong[];
}

export type ImportProgress = (done: number, total: number) => void;

/** Spotify's public page lists no more than this. */
export const SPOTIFY_LIMIT = 100;
const YOUTUBE_LIMIT = 1000;

export function parsePlaylistLink(kind: ImportKind, link: string): { type: string; id: string } | null {
  const text = link.trim();
  if (kind === 'spotify') {
    const match = /(?:open\.spotify\.com\/(?:intl-[\w-]+\/)?|spotify:)(playlist|album)[/:]([A-Za-z0-9]+)/.exec(text);
    return match ? { type: match[1], id: match[2] } : null;
  }
  const match = /(?:youtube\.com|youtu\.be)\/.*[?&]list=([\w-]+)/.exec(text);
  return match ? { type: 'playlist', id: match[1] } : null;
}

function findAll(node: any, key: string, out: any[] = []): any[] {
  if (Array.isArray(node)) node.forEach((n) => findAll(n, key, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === key) out.push(v);
      else findAll(v, key, out);
    }
  }
  return out;
}

async function readSpotify(type: string, id: string, signal?: AbortSignal) {
  const res = await fetch(`https://open.spotify.com/embed/${type}/${id}`, { signal });
  const json = res.ok ? /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(await res.text())?.[1] : undefined;
  const entity = json ? JSON.parse(json).props?.pageProps?.state?.data?.entity : undefined;
  if (!entity?.trackList?.length) throw new Error('Spotify did not show that playlist. Is it public?');

  const songs: MissingSong[] = entity.trackList.map((t: any) => ({
    title: String(t.title ?? ''),
    artist: String(t.subtitle ?? '').replace(/\u00a0/g, ' '),
    duration: Math.round((t.duration ?? 0) / 1000),
  }));
  return { name: String(entity.name ?? 'Spotify playlist'), songs };
}

/** Letters and digits only, for comparing titles. */
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

/**
 * Every search returns something for almost any words, including covers and other
 * songs with the same name, so a result only counts if the title matches and it
 * is by one of the song's artists. Where the artist is written differently, or an
 * upload is by a record label, a length within a couple of seconds stands in.
 */
function sameSong(song: MissingSong, track: Track, anyUploader: boolean): boolean {
  // The title without "(feat. …)" or " - Remastered".
  const title = plain(song.title.split(/ \(| - /)[0]);
  if (!plain(track.title).includes(title) || /karaoke/i.test(`${track.title} ${track.artist}`)) return false;
  // Videos often name the artist in the title rather than as the channel.
  const by = plain(anyUploader ? `${track.artist} ${track.title}` : track.artist);
  const named = song.artist.split(/,|&/).some((name) => plain(name) !== '' && by.includes(plain(name)));
  const off = Math.abs(track.duration - song.duration);
  // A video may open or close with more than the song.
  if (anyUploader) return named ? off <= 30 : off <= 2 && title.length >= 6;
  return named || (off <= 2 && title.length >= 6);
}

interface Place {
  id: 'youtube' | 'jiosaavn' | 'video';
  search: (query: string, signal?: AbortSignal) => Promise<Track[]>;
}
const PLACES: Place[] = [
  { id: 'youtube', search: youtube.search },
  { id: 'jiosaavn', search: jiosaavn.search },
  { id: 'video', search: searchVideoSite },
];

/** Places that have started refusing; asking again only makes the block last longer. */
type Blocked = Set<Place['id']>;

async function match(song: MissingSong, blocked: Blocked, signal?: AbortSignal): Promise<Track | null> {
  const title = song.title.split(/ \(| - /)[0];
  const first = song.artist.split(/,|&/)[0].trim();
  for (const place of PLACES) {
    // A long list of artists can find nothing where fewer words do.
    const queries = place.id === 'jiosaavn' ? [`${song.title} ${song.artist}`, `${title} ${first}`, title] : [`${song.title} ${song.artist}`];
    for (const query of new Set(queries)) {
      if (blocked.has(place.id)) break;
      try {
        const results = await place.search(query, signal);
        const found = results.filter((t) => sameSong(song, t, place.id === 'video')).slice(0, 5);
        // The first result of about the right length, else the first result.
        const best = found.find((t) => Math.abs(t.duration - song.duration) <= 5) ?? found[0];
        if (best) return best;
      } catch (error) {
        if (signal?.aborted) throw new Error('Import cancelled');
        if (/returned (403|429)/.test(String(error))) blocked.add(place.id);
      }
    }
  }
  return null;
}

/** Looks each song up, keeping their order; null where none of the places has it. */
export async function findSongs(songs: MissingSong[], onProgress?: ImportProgress, signal?: AbortSignal) {
  const matches: (Track | null)[] = new Array(songs.length).fill(null);
  let next = 0;
  let done = 0;
  const blocked: Blocked = new Set();
  onProgress?.(0, songs.length);

  // Two searches at a time (more gets the network blocked), keeping the playlist's order.
  const worker = async () => {
    while (next < songs.length) {
      if (signal?.aborted) throw new Error('Import cancelled');
      const index = next++;
      matches[index] = await match(songs[index], blocked, signal);
      onProgress?.(++done, songs.length);
    }
  };
  await Promise.all([worker(), worker()]);
  return { matches, blocked };
}

async function importSpotify(
  type: string,
  id: string,
  onProgress?: ImportProgress,
  signal?: AbortSignal,
): Promise<ImportedPlaylist> {
  const { name, songs } = await readSpotify(type, id, signal);
  const { matches, blocked } = await findSongs(songs, onProgress, signal);

  return {
    name,
    tracks: matches.filter((t): t is Track => t !== null),
    total: songs.length,
    truncated: songs.length >= SPOTIFY_LIMIT,
    youtubeBlocked: blocked.has('youtube'),
    missing: songs.filter((_, index) => !matches[index]),
  };
}

const seconds = (text: string) => text.split(':').reduce((total, part) => total * 60 + Number(part), 0);

function toVideoTrack(item: any): Track | null {
  if (item.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO' || !item.contentId) return null;
  const meta = item.metadata?.lockupMetadataViewModel;
  const title: string | undefined = meta?.title?.content;
  const duration = findAll(item.contentImage, 'thumbnailBadgeViewModel')
    .map((b) => String(b.text ?? ''))
    .find((t) => /^(\d+:)?\d+:\d\d$/.test(t));
  // Private and deleted videos have no length.
  if (!title || !duration) return null;
  const channel: string =
    meta.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content ?? '';

  return {
    source: 'youtube',
    id: item.contentId,
    title,
    artist: channel.replace(/ - Topic$/, ''),
    artwork: `https://i.ytimg.com/vi/${item.contentId}/hqdefault.jpg`,
    duration: seconds(duration),
  };
}

/** The token for the next page sits beside the videos in their list. */
function nextPageToken(node: any): string | undefined {
  if (Array.isArray(node) && node.some((n) => n?.lockupViewModel)) {
    const rest = node.filter((n) => !n?.lockupViewModel);
    return findAll(rest, 'token')[0];
  }
  if (node && typeof node === 'object') {
    for (const child of Object.values(node)) {
      const token = nextPageToken(child);
      if (token) return token;
    }
  }
  return undefined;
}

async function browse(body: object, signal?: AbortSignal): Promise<any> {
  const res = await fetch('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en', gl: 'US' } },
      ...body,
    }),
    signal,
  });
  if (!res.ok) throw new Error('YouTube did not show that playlist. Is it public?');
  return res.json();
}

async function importYouTube(id: string, onProgress?: ImportProgress, signal?: AbortSignal): Promise<ImportedPlaylist> {
  if (id.startsWith('RD')) throw new Error('YouTube mixes cannot be imported. Use a normal playlist.');
  let page = await browse({ browseId: `VL${id}` }, signal);
  const name = String(page.metadata?.playlistMetadataRenderer?.title ?? 'YouTube playlist');
  const tracks: Track[] = [];
  let total = 0;
  let token: string | undefined;

  for (;;) {
    const items = findAll(page, 'lockupViewModel').filter((i) => i.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO');
    total += items.length;
    tracks.push(...items.map(toVideoTrack).filter((t): t is Track => t !== null));
    onProgress?.(tracks.length, 0);
    token = nextPageToken(page);
    if (!token || !items.length || total >= YOUTUBE_LIMIT) break;
    page = await browse({ continuation: token }, signal);
  }

  if (!tracks.length) throw new Error('No songs found. Is the playlist public?');
  return { name, tracks, total, truncated: Boolean(token) && total >= YOUTUBE_LIMIT };
}

export async function importPlaylist(
  kind: ImportKind,
  link: string,
  onProgress?: ImportProgress,
  signal?: AbortSignal,
): Promise<ImportedPlaylist> {
  const parsed = parsePlaylistLink(kind, link);
  if (!parsed) {
    throw new Error(
      kind === 'spotify'
        ? 'Paste a Spotify playlist or album link.'
        : 'Paste a YouTube playlist link (it contains "list=").',
    );
  }
  return kind === 'spotify'
    ? importSpotify(parsed.type, parsed.id, onProgress, signal)
    : importYouTube(parsed.id, onProgress, signal);
}
