/**
 * What goes to the cloud, and how two copies of a library are combined.
 * Downloads and files on the phone stay on the phone: another device has neither.
 */

import type { LikedArtist } from '@/store/likesStore';
import type { Playlist, Song } from '@/types';

export interface CloudLibrary {
  playlists: Playlist[];
  likedSongs: Song[];
  likedArtists: LikedArtist[];
}

const LOCAL_ONLY_PLAYLIST_ID = 'downloaded';

function cloudSongs(songs: Song[]): Song[] {
  return songs
    .filter((song) => song.source !== 'local')
    .map(({ localUri: _file, suggested: _pick, ...song }) => song);
}

export function toCloud(library: CloudLibrary): CloudLibrary {
  return {
    playlists: library.playlists
      .filter((p) => p.id !== LOCAL_ONLY_PLAYLIST_ID)
      .map((p) => ({ ...p, songs: cloudSongs(p.songs) })),
    likedSongs: cloudSongs(library.likedSongs),
    likedArtists: library.likedArtists,
  };
}

function union<T extends { id: string }>(first: T[], second: T[]): T[] {
  const seen = new Set(first.map((item) => item.id));
  return [...first, ...second.filter((item) => !seen.has(item.id))];
}

/** Everything from both, the phone's order first. */
export function mergeLibraries(phone: CloudLibrary, cloud: CloudLibrary): CloudLibrary {
  const playlists = union(phone.playlists, cloud.playlists).map((playlist) => {
    const other = cloud.playlists.find((p) => p.id === playlist.id);
    return other ? { ...playlist, cover: playlist.cover ?? other.cover, songs: union(playlist.songs, other.songs) } : playlist;
  });
  return {
    playlists,
    likedSongs: union(phone.likedSongs, cloud.likedSongs),
    likedArtists: union(phone.likedArtists, cloud.likedArtists),
  };
}
