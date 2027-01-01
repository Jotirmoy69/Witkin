/**
 * What Home shows to discover: charts, top artists, moods & genres and their
 * playlists, from the same internal API as `youtubeBrowse.ts`. No region is
 * sent, so YouTube answers for wherever the connection is.
 */
import { SourceError, type Track } from './types';
import { findAll, seconds } from './youtube';
import { api, image, pageType, rows, text, toSongRow, type ArtistSummary } from './youtubeBrowse';

export interface PlaylistSummary {
  /** Browse ID of the playlist (starts with "VL"). */
  id: string;
  title: string;
  subtitle: string;
  artwork: string;
}

export interface PlaylistPage extends PlaylistSummary {
  description: string;
  tracks: Track[];
}

export interface Charts {
  /** The first one is today's ranking. */
  charts: PlaylistSummary[];
  artists: ArtistSummary[];
}

export interface Mood {
  /** Opaque token that opens the category. */
  params: string;
  title: string;
}

export interface MoodGroup {
  /** "Moods & moments" or "Genres". */
  title: string;
  moods: Mood[];
}

export interface PlaylistShelf {
  title: string;
  playlists: PlaylistSummary[];
}

const browse = (body: object, signal?: AbortSignal) => api('browse', body, signal, null);

const unique = <T extends { id: string }>(items: T[]): T[] => [...new Map(items.map((i) => [i.id, i])).values()];

const sections = (data: any): any[] => findAll(data, 'sectionListRenderer')[0]?.contents ?? [];

const playlistCards = (node: any): PlaylistSummary[] =>
  unique(
    findAll(node, 'musicTwoRowItemRenderer').flatMap((item) => {
      const endpoint = item.navigationEndpoint?.browseEndpoint;
      if (pageType(endpoint) !== 'MUSIC_PAGE_TYPE_PLAYLIST') return [];
      return [{ id: endpoint.browseId, title: text(item.title), subtitle: text(item.subtitle), artwork: image(item.thumbnailRenderer) }];
    }),
  );

/** YouTube Music's own playlists only: they are curated and plainly named. */
const FEATURED_FILTER = 'EgeKAQQoADgBagwQDhAKEAMQBRAJEAQ%3D';

export async function searchPlaylists(query: string, signal?: AbortSignal): Promise<PlaylistSummary[]> {
  const data = await api('search', { query, params: FEATURED_FILTER }, signal, null);
  return unique(
    rows(data).flatMap((item) => {
      const endpoint = item.navigationEndpoint?.browseEndpoint;
      if (pageType(endpoint) !== 'MUSIC_PAGE_TYPE_PLAYLIST') return [];
      const title = text(item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
      return [{ id: endpoint.browseId, title, subtitle: '', artwork: image(item.thumbnail) }];
    }),
  );
}

/** What YouTube Music would play after a song: the same feel, and well-known songs. */
export async function getRadio(videoId: string, signal?: AbortSignal): Promise<Track[]> {
  const data = await api('next', { videoId, playlistId: `RDAMVM${videoId}`, isAudioOnly: true }, signal, null);
  return findAll(data, 'playlistPanelVideoRenderer').flatMap((item) => {
    const title = text(item.title);
    if (!item.videoId || !title) return [];
    const length = text(item.lengthText);
    return [
      {
        source: 'youtube' as const,
        id: item.videoId as string,
        title,
        artist: text(item.shortBylineText ?? item.longBylineText).split(' \u2022 ')[0],
        artwork: image(item.thumbnail),
        duration: length ? seconds(length) : 0,
      },
    ];
  });
}

export async function getCharts(signal?: AbortSignal): Promise<Charts> {
  const data = await browse({ browseId: 'FEmusic_charts' }, signal);
  const charts = playlistCards(data);
  const artists = unique(
    rows(data).flatMap((item) => {
      const endpoint = item.navigationEndpoint?.browseEndpoint;
      if (!endpoint?.browseId?.startsWith('UC')) return [];
      const [name, subtitle] = item.flexColumns.map((c: any) => text(c.musicResponsiveListItemFlexColumnRenderer?.text));
      return [{ id: endpoint.browseId, name, subtitle: subtitle ?? '', image: image(item.thumbnail) }];
    }),
  );
  if (!charts.length && !artists.length) throw new SourceError('youtube', 'No charts right now');
  return { charts, artists };
}

export async function getMoods(signal?: AbortSignal): Promise<MoodGroup[]> {
  const data = await browse({ browseId: 'FEmusic_moods_and_genres' }, signal);
  const groups = sections(data).flatMap((section) => {
    const grid = section.gridRenderer;
    const moods: Mood[] = findAll(grid, 'musicNavigationButtonRenderer').flatMap((button) => {
      const params = button.clickCommand?.browseEndpoint?.params;
      return params ? [{ params, title: text(button.buttonText) }] : [];
    });
    return moods.length ? [{ title: text(grid.header?.gridHeaderRenderer?.title), moods }] : [];
  });
  if (!groups.length) throw new SourceError('youtube', 'No moods right now');
  return groups;
}

/** The shelves of playlists behind a mood or a genre. */
export async function getMoodPlaylists(params: string, signal?: AbortSignal): Promise<PlaylistShelf[]> {
  const data = await browse({ browseId: 'FEmusic_moods_and_genres_category', params }, signal);
  const shelves = sections(data).flatMap((section) => {
    const shelf = section.musicCarouselShelfRenderer ?? section.gridRenderer;
    const playlists = playlistCards(shelf);
    const header = shelf?.header?.musicCarouselShelfBasicHeaderRenderer ?? shelf?.header?.gridHeaderRenderer;
    return playlists.length ? [{ title: text(header?.title) || 'Playlists', playlists }] : [];
  });
  if (!shelves.length) throw new SourceError('youtube', 'No playlists here right now');
  return shelves;
}

export async function getPlaylist(id: string, signal?: AbortSignal): Promise<PlaylistPage> {
  let data = await browse({ browseId: id }, signal);
  // Now and then the answer comes back without the page in it; ask once more.
  if (!findAll(data, 'musicResponsiveHeaderRenderer')[0]) data = await browse({ browseId: id }, signal);
  const header = findAll(data, 'musicResponsiveHeaderRenderer')[0];
  const title = text(header?.title);
  if (!title) throw new SourceError('youtube', 'Playlist not found');

  const artwork = image(header.thumbnail);
  // Only the playlist's own rows: a shelf of suggestions can follow them.
  const tracks = rows(findAll(data, 'musicPlaylistShelfRenderer')[0])
    .map((item) => toSongRow(item, { artist: '', artwork }))
    .filter((t): t is Track => t !== null);

  return {
    id,
    title,
    subtitle: text(header.secondSubtitle),
    description: text(findAll(header, 'musicDescriptionShelfRenderer')[0]?.description),
    artwork,
    // A song listed twice would give two rows the same key.
    tracks: unique(tracks),
  };
}
