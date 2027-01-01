/**
 * libraryStore - user-created playlists plus the protected downloaded playlist.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { savedJson } from '@/store/savedJson';
import { toast } from '@/store/toastStore';
import type { MissingSong, Playlist, Song } from '@/types';

export const DOWNLOADED_PLAYLIST_ID = 'downloaded';

/** What one account may keep. The database refuses more, so change both together. */
export const MAX_PLAYLISTS = 30;
export const MAX_SONGS = 3000;

const FULL_PLAYLISTS = `You can keep up to ${MAX_PLAYLISTS} playlists. Delete one to add another.`;
const FULL_SONGS = `Your playlists can hold up to ${MAX_SONGS} songs. Remove some to add more.`;

/** The downloaded list belongs to the phone and does not count. */
const own = (playlists: Playlist[]) => playlists.filter((p) => p.id !== DOWNLOADED_PLAYLIST_ID);
const room = (playlists: Playlist[]) => MAX_SONGS - own(playlists).reduce((sum, p) => sum + p.songs.length, 0);

function downloadedPlaylist(songs: Song[] = []): Playlist {
  return {
    id: DOWNLOADED_PLAYLIST_ID,
    name: 'downloaded',
    description: 'Songs saved on this phone.',
    songs,
    createdAt: -1,
  };
}

function ensureDownloadedPlaylist(playlists: Playlist[]): Playlist[] {
  const existing = playlists.find((p) => p.id === DOWNLOADED_PLAYLIST_ID);
  if (!existing) return [downloadedPlaylist(), ...playlists];

  // Only downloaded songs belong here; earlier versions let any song be added by hand.
  const songs = existing.songs.filter((song) => song.localUri);
  return [
    { ...downloadedPlaylist(), ...existing, songs, id: DOWNLOADED_PLAYLIST_ID, name: 'downloaded' },
    ...playlists.filter((p) => p.id !== DOWNLOADED_PLAYLIST_ID),
  ];
}

interface LibraryState {
  playlists: Playlist[];

  /** Null when there are already as many as allowed. */
  createPlaylist: (name: string) => Playlist | null;
  /** Create a playlist already holding `songs`, without repeats. */
  addPlaylist: (name: string, songs: Song[], missing?: MissingSong[]) => Playlist | null;
  /** Forget the songs an import could not find. */
  clearMissing: (playlistId: string) => void;
  /** Add the ones since found to the playlist, and keep listing the rest. */
  fillMissing: (playlistId: string, found: Song[], missing: MissingSong[]) => boolean;
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, name: string) => void;
  updatePlaylistDescription: (playlistId: string, description: string) => void;
  /** `undefined` goes back to the first song's poster. */
  setPlaylistCover: (playlistId: string, cover: string | undefined) => void;
  togglePinned: (playlistId: string) => void;
  setShareCode: (playlistId: string, shareCode: string) => void;
  setSharedFrom: (playlistId: string, sharedFrom: string) => void;
  addToPlaylist: (playlistId: string, song: Song) => void;
  addToDownloaded: (song: Song) => void;
  removeFromPlaylist: (playlistId: string, songId: string) => void;
  movePlaylistSong: (playlistId: string, fromIndex: number, toIndex: number) => void;
}

let playlistCounter = 0;
function nextPlaylistId(): string {
  playlistCounter += 1;
  return `pl_${Date.now().toString(36)}_${playlistCounter}`;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      playlists: [downloadedPlaylist()],

      createPlaylist: (name) => {
        if (own(get().playlists).length >= MAX_PLAYLISTS) {
          toast.error(FULL_PLAYLISTS);
          return null;
        }
        const trimmed = name.trim();
        const playlist: Playlist = {
          id: nextPlaylistId(),
          name: trimmed.length > 0 ? trimmed : 'New Playlist',
          description: '',
          songs: [],
          createdAt: get().playlists.length,
        };
        set((state) => ({ playlists: [playlist, ...state.playlists] }));
        return playlist;
      },

      clearMissing: (playlistId) =>
        set((state) => ({
          playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, missing: undefined } : p)),
        })),

      fillMissing: (playlistId, found, missing) => {
        const playlist = get().playlists.find((p) => p.id === playlistId);
        if (!playlist) return false;
        const songs = [...new Map([...playlist.songs, ...found].map((s) => [s.id, s])).values()];
        if (songs.length - playlist.songs.length > Math.max(0, room(get().playlists))) {
          toast.error(FULL_SONGS);
          return false;
        }
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId ? { ...p, songs, missing: missing.length ? missing : undefined } : p,
          ),
        }));
        return true;
      },

      addPlaylist: (name, songs, missing) => {
        const unique = [...new Map(songs.map((s) => [s.id, s])).values()];
        const space = Math.max(0, room(get().playlists));
        if (unique.length && !space) {
          toast.error(FULL_SONGS);
          return null;
        }
        const created = get().createPlaylist(name);
        if (!created) return null;
        const playlist: Playlist = {
          ...created,
          songs: unique.slice(0, space),
          ...(missing?.length ? { missing } : null),
        };
        set((state) => ({ playlists: state.playlists.map((p) => (p.id === playlist.id ? playlist : p)) }));
        return playlist;
      },

      deletePlaylist: (playlistId) =>
        set((state) => ({
          playlists:
            playlistId === DOWNLOADED_PLAYLIST_ID
              ? state.playlists
              : state.playlists.filter((p) => p.id !== playlistId),
        })),

      renamePlaylist: (playlistId, name) =>
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId && playlistId !== DOWNLOADED_PLAYLIST_ID
              ? { ...p, name: name.trim() || p.name }
              : p,
          ),
        })),

      updatePlaylistDescription: (playlistId, description) =>
        set((state) => ({
          playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, description } : p)),
        })),

      setPlaylistCover: (playlistId, cover) =>
        set((state) => ({
          playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, cover } : p)),
        })),

      togglePinned: (playlistId) =>
        set((state) => ({
          playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, pinned: !p.pinned } : p)),
        })),

      setShareCode: (playlistId, shareCode) =>
        set((state) => ({
          playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, shareCode } : p)),
        })),

      setSharedFrom: (playlistId, sharedFrom) =>
        set((state) => ({
          playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, sharedFrom } : p)),
        })),

      addToPlaylist: (playlistId, song) => {
        const target = get().playlists.find((p) => p.id === playlistId);
        if (target && !target.songs.some((s) => s.id === song.id) && room(get().playlists) <= 0) {
          return toast.error(FULL_SONGS);
        }
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId && playlistId !== DOWNLOADED_PLAYLIST_ID && !p.songs.some((s) => s.id === song.id)
              ? { ...p, songs: [...p.songs, song] }
              : p,
          ),
        }));
      },

      addToDownloaded: (song) =>
        set((state) => ({
          playlists: ensureDownloadedPlaylist(state.playlists).map((p) =>
            p.id === DOWNLOADED_PLAYLIST_ID && !p.songs.some((s) => s.id === song.id)
              ? { ...p, songs: [song, ...p.songs] }
              : p,
          ),
        })),

      removeFromPlaylist: (playlistId, songId) =>
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId && playlistId !== DOWNLOADED_PLAYLIST_ID
              ? { ...p, songs: p.songs.filter((s) => s.id !== songId) }
              : p,
          ),
        })),

      movePlaylistSong: (playlistId, fromIndex, toIndex) =>
        set((state) => ({
          playlists: state.playlists.map((playlist) => {
            if (playlist.id !== playlistId) return playlist;
            const nextSongs = [...playlist.songs];
            if (
              fromIndex < 0 ||
              fromIndex >= nextSongs.length ||
              toIndex < 0 ||
              toIndex >= nextSongs.length ||
              fromIndex === toIndex
            ) {
              return playlist;
            }
            const [song] = nextSongs.splice(fromIndex, 1);
            nextSongs.splice(toIndex, 0, song);
            return { ...playlist, songs: nextSongs };
          }),
        })),
    }),
    {
      name: 'witkin-library',
      // At once: the account remembers what it last sent, and the two must match.
      storage: savedJson(),
      partialize: (state) => ({ playlists: state.playlists }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<LibraryState> | undefined;
        return {
          ...current,
          ...saved,
          playlists: ensureDownloadedPlaylist(Array.isArray(saved?.playlists) ? saved.playlists : current.playlists),
        };
      },
    },
  ),
);