/**
 * libraryStore - user-created playlists plus the protected downloaded playlist.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { MissingSong, Playlist, Song } from '@/types';

export const DOWNLOADED_PLAYLIST_ID = 'downloaded';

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

  createPlaylist: (name: string) => Playlist;
  /** Create a playlist already holding `songs`, without repeats. */
  addPlaylist: (name: string, songs: Song[], missing?: MissingSong[]) => Playlist;
  /** Forget the songs an import could not find. */
  clearMissing: (playlistId: string) => void;
  /** Add the ones since found to the playlist, and keep listing the rest. */
  fillMissing: (playlistId: string, found: Song[], missing: MissingSong[]) => void;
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

      fillMissing: (playlistId, found, missing) =>
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId
              ? {
                  ...p,
                  songs: [...new Map([...p.songs, ...found].map((s) => [s.id, s])).values()],
                  missing: missing.length ? missing : undefined,
                }
              : p,
          ),
        })),

      addPlaylist: (name, songs, missing) => {
        const playlist: Playlist = {
          ...get().createPlaylist(name),
          songs: [...new Map(songs.map((s) => [s.id, s])).values()],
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

      addToPlaylist: (playlistId, song) =>
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId && playlistId !== DOWNLOADED_PLAYLIST_ID && !p.songs.some((s) => s.id === song.id)
              ? { ...p, songs: [...p.songs, song] }
              : p,
          ),
        })),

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
      storage: createJSONStorage(() => AsyncStorage),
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