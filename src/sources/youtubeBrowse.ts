/**
 * Artists and albums from YouTube Music's internal API (no key), the same one
 * `youtube.ts` searches with. Unofficial: if pages come back empty, the layout
 * of the answers has changed.
 */
import { SourceError, type Track } from './types';
import { findAll, post, seconds, youtube } from './youtube';

export interface ArtistSummary {
  /** Stable YouTube Music browse ID (starts with "UC"). */
  id: string;
  name: string;
  image: string;
  /** Audience line, such as "63.6M monthly audience"; may be empty. */
  subtitle: string;
}

export interface AlbumSummary {
  /** Stable YouTube Music browse ID (starts with "MPRE"). */
  id: string;
  title: string;
  /** Empty in an artist's own release lists. */
  artist: string;
  year: string;
  /** "Album", "Single" or "EP". */
  type: string;
  artwork: string;
}

/** Where the full list behind a shelf lives. */
export interface MoreLink {
  id: string;
  params?: string;
}

export interface ArtistPage extends ArtistSummary {
  description: string;
  topSongs: Track[];
  albums: AlbumSummary[];
  singles: AlbumSummary[];
  moreAlbums?: MoreLink;
  moreSingles?: MoreLink;
  similar: ArtistSummary[];
}

export interface AlbumPage extends AlbumSummary {
  artistId?: string;
  description: string;
  tracks: Track[];
}

const ARTISTS_FILTER = 'EgWKAQIgAWoKEAkQBRAKEAMQBA==';
const ALBUMS_FILTER = 'EgWKAQIYAWoKEAkQBRAKEAMQBA==';

/** `gl: null` leaves the region to YouTube, which picks it from the connection. */
export function api(endpoint: 'search' | 'browse' | 'next', body: object, signal?: AbortSignal, gl: string | null = 'US'): Promise<any> {
  return post(
    `https://music.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false`,
    {
      context: {
        client: {
          clientName: 'WEB_REMIX',
          clientVersion: `1.${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.01.00`,
          // English, because shelves are told apart by their titles.
          hl: 'en',
          ...(gl ? { gl } : null),
        },
      },
      ...body,
    },
    { Origin: 'https://music.youtube.com' },
    signal,
  );
}

export const text = (node: any): string => (node?.runs ?? []).map((r: any) => r.text).join('');

/** The largest thumbnail anywhere under `node`, asked for as a 544px square. */
export function image(node: any): string {
  const thumbs: any[] = findAll(node, 'thumbnails')[0] ?? [];
  return String(thumbs[thumbs.length - 1]?.url ?? '').replace(/=w\d+-h\d+/, '=w544-h544');
}

export function pageType(endpoint: any): string {
  return endpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType ?? '';
}

/** The first text run that links to a page of the given type. */
function linked(node: any, type: 'ARTIST' | 'ALBUM'): { id: string; name: string } | undefined {
  for (const runs of findAll(node, 'runs')) {
    for (const run of runs) {
      const endpoint = run.navigationEndpoint?.browseEndpoint;
      if (pageType(endpoint) === `MUSIC_PAGE_TYPE_${type}`) return { id: endpoint.browseId, name: run.text };
    }
  }
  return undefined;
}

const columns = (item: any): string[] =>
  (item.flexColumns ?? []).map((c: any) => text(c.musicResponsiveListItemFlexColumnRenderer?.text));

/** A song row of an artist's playlist or of an album. */
export function toSongRow(item: any, fallback: { artist: string; artwork: string; album?: string }): Track | null {
  const id: string | undefined = item.playlistItemData?.videoId;
  const [title, artist] = columns(item);
  if (!id || !title) return null;
  const length = text(item.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text);
  return {
    source: 'youtube',
    id,
    title,
    artist: artist || fallback.artist,
    album: linked(item, 'ALBUM')?.name ?? fallback.album,
    artwork: image(item.thumbnail) || fallback.artwork,
    duration: /^(\d+:)?\d+:\d\d$/.test(length) ? seconds(length) : 0,
  };
}

export const rows = (node: any): any[] => findAll(node, 'musicResponsiveListItemRenderer');
const isTrack = (t: Track | null): t is Track => t !== null;

/** A card in a shelf or grid that leads to an album. */
function toAlbumCard(item: any, kind: string): AlbumSummary | null {
  const endpoint = item.navigationEndpoint?.browseEndpoint;
  if (pageType(endpoint) !== 'MUSIC_PAGE_TYPE_ALBUM') return null;
  // "Album • 2020", or only the year.
  const parts = text(item.subtitle).split(' • ');
  const year = parts.find((p) => /^\d{4}$/.test(p)) ?? '';
  return {
    id: endpoint.browseId,
    title: text(item.title),
    artist: '',
    year,
    type: parts.find((p) => p !== year) ?? kind,
    artwork: image(item.thumbnailRenderer),
  };
}

/** `kind` names releases whose card carries only the year. */
const albumCards = (node: any, kind = 'Album'): AlbumSummary[] =>
  findAll(node, 'musicTwoRowItemRenderer')
    .map((item) => toAlbumCard(item, kind))
    .filter((a): a is AlbumSummary => a !== null);

export async function searchArtists(query: string, signal?: AbortSignal): Promise<ArtistSummary[]> {
  const data = await api('search', { query, params: ARTISTS_FILTER }, signal);
  return rows(data).flatMap((item) => {
    const endpoint = item.navigationEndpoint?.browseEndpoint;
    if (pageType(endpoint) !== 'MUSIC_PAGE_TYPE_ARTIST') return [];
    const [name, meta = ''] = columns(item);
    return [{ id: endpoint.browseId, name, image: image(item.thumbnail), subtitle: meta.replace(/^Artist( • )?/, '') }];
  });
}

export async function searchAlbums(query: string, signal?: AbortSignal): Promise<AlbumSummary[]> {
  const data = await api('search', { query, params: ALBUMS_FILTER }, signal);
  return rows(data).flatMap((item) => {
    const endpoint = item.navigationEndpoint?.browseEndpoint;
    if (pageType(endpoint) !== 'MUSIC_PAGE_TYPE_ALBUM') return [];
    // "Album • Artist • 2020".
    const [title, meta = ''] = columns(item);
    const parts = meta.split(' • ');
    const year = /^\d{4}$/.test(parts[parts.length - 1]) ? parts.pop()! : '';
    return [{ id: endpoint.browseId, title, type: parts[0], artist: parts.slice(1).join(', '), year, artwork: image(item.thumbnail) }];
  });
}

export async function getArtist(id: string, signal?: AbortSignal): Promise<ArtistPage> {
  const data = await api('browse', { browseId: id }, signal);
  const header = data.header?.musicImmersiveHeaderRenderer ?? data.header?.musicVisualHeaderRenderer;
  const name = text(header?.title);
  if (!name) throw new SourceError('youtube', 'Artist not found');

  const page: ArtistPage = {
    id,
    name,
    image: image(header.foregroundThumbnail ?? header.thumbnail),
    subtitle: text(header.monthlyListenerCount),
    description: text(header.description),
    topSongs: [],
    albums: [],
    singles: [],
    similar: [],
  };

  let topSongs: any;
  for (const section of findAll(data, 'sectionListRenderer')[0]?.contents ?? []) {
    const songs = section.musicShelfRenderer;
    if (songs && !topSongs) topSongs = songs;
    const shelf = section.musicCarouselShelfRenderer;
    if (!shelf) continue;
    const heading = shelf.header?.musicCarouselShelfBasicHeaderRenderer?.title;
    const title = text(heading);
    const endpoint = heading?.runs?.[0]?.navigationEndpoint?.browseEndpoint;
    const more = endpoint ? { id: endpoint.browseId, params: endpoint.params } : undefined;
    if (title === 'Albums') {
      page.albums = albumCards(shelf);
      page.moreAlbums = more;
    } else if (/^Singles/.test(title)) {
      page.singles = albumCards(shelf, 'Single');
      page.moreSingles = more;
    } else {
      for (const item of findAll(shelf, 'musicTwoRowItemRenderer')) {
        const target = item.navigationEndpoint?.browseEndpoint;
        if (pageType(target) !== 'MUSIC_PAGE_TYPE_ARTIST') continue;
        page.similar.push({
          id: target.browseId,
          name: text(item.title),
          image: image(item.thumbnailRenderer),
          subtitle: text(item.subtitle),
        });
      }
    }
  }

  const fallback = { artist: name, artwork: page.image };
  page.topSongs = rows(topSongs)
    .map((item) => toSongRow(item, fallback))
    .filter(isTrack);

  // The page lists five songs without lengths; the playlist behind it has more.
  const playlist = topSongs?.bottomEndpoint?.browseEndpoint?.browseId;
  if (playlist) {
    try {
      const all = rows(await api('browse', { browseId: playlist }, signal))
        .map((item) => toSongRow(item, fallback))
        .filter(isTrack);
      if (all.length > 0) page.topSongs = all.slice(0, 30);
    } catch {
      // The five from the page will do.
    }
  }
  return page;
}

/** The full list behind an artist's "Albums" or "Singles" shelf. */
export async function getReleases(more: MoreLink, signal?: AbortSignal): Promise<AlbumSummary[]> {
  return albumCards(await api('browse', { browseId: more.id, params: more.params }, signal));
}

export async function getAlbum(id: string, signal?: AbortSignal): Promise<AlbumPage> {
  const data = await api('browse', { browseId: id }, signal);
  const header = findAll(data, 'musicResponsiveHeaderRenderer')[0];
  const title = text(header?.title);
  if (!title) throw new SourceError('youtube', 'Album not found');

  const artist = text(header.straplineTextOne);
  const artwork = image(header.thumbnail);
  const [type = 'Album', year = ''] = text(header.subtitle).split(' • ');
  const fallback = { artist, artwork, album: title };
  return {
    id,
    title,
    artist,
    artistId: linked(header.straplineTextOne, 'ARTIST')?.id,
    type,
    year,
    artwork,
    description: text(findAll(header, 'musicDescriptionShelfRenderer')[0]?.description),
    // Only the track list: the shelves below it recommend other albums.
    tracks: rows(findAll(data, 'musicShelfRenderer')[0] ?? findAll(data, 'musicPlaylistShelfRenderer')[0])
      .map((item) => toSongRow(item, fallback))
      .filter(isTrack),
  };
}

/** What a song knows about itself. `videoId` only for YouTube songs. */
export interface SongHint {
  videoId?: string;
  title?: string;
  artist?: string;
}

/** The artist and album that YouTube Music links from a video's player. */
async function linksOf(videoId: string, signal?: AbortSignal) {
  const data = await api('next', { videoId, isAudioOnly: true }, signal);
  const item = findAll(data, 'playlistPanelVideoRenderer').find((v) => v.videoId === videoId);
  return { artist: linked(item?.longBylineText, 'ARTIST'), album: linked(item?.longBylineText, 'ALBUM') };
}

const plain = (s: string) => s.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
const splitArtists = (names: string) => names.replace(/ - Topic$/, '').split(/,| & | feat\.? | ft\.? | x /i).map((n) => n.trim());
const firstArtist = (names: string) => splitArtists(names)[0];

/** The browse ID of a song's (first) artist. */
export async function findArtistId({ videoId, artist = '' }: SongHint, signal?: AbortSignal): Promise<string> {
  if (videoId) {
    const found = (await linksOf(videoId, signal)).artist;
    if (found) return found.id;
  }
  // The whole name first, for bands such as "Simon & Garfunkel".
  for (const name of new Set([artist.replace(/ - Topic$/, ''), firstArtist(artist)])) {
    if (!name) continue;
    const results = await searchArtists(name, signal);
    const match = results.find((a) => plain(a.name) === plain(name));
    if (match) return match.id;
    if (name === firstArtist(artist) && results[0]) return results[0].id;
  }
  throw new SourceError('youtube', 'Artist not found');
}

/** The browse ID of the album a song is on. */
export async function findAlbumId({ videoId, title = '', artist = '' }: SongHint, signal?: AbortSignal): Promise<string> {
  if (videoId) {
    const found = (await linksOf(videoId, signal)).album;
    if (found) return found.id;
  }
  // A video, or a song from elsewhere: look for the same song with an album.
  const query = `${title.replace(/\(.*?\)|\[.*?\]/g, '')} ${firstArtist(artist)}`.trim();
  const songs = await youtube.search(query, signal);
  const wanted = plain(title);
  // Sources order a song's artists differently, so any of them will do.
  const who = splitArtists(artist).map(plain).filter(Boolean);
  for (const song of songs.slice(0, 5)) {
    const name = plain(song.title);
    if (!name || !(wanted.includes(name) || name.includes(wanted))) continue;
    if (who.length > 0 && !who.some((n) => plain(song.artist).includes(n))) continue;
    const found = (await linksOf(song.id, signal)).album;
    if (found) return found.id;
  }
  throw new SourceError('youtube', 'No album found for this song');
}
