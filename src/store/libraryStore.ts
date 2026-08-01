/**
 * libraryStore — liked songs and user playlists.
 *
 * In-memory for this build (no persistence layer specified). The shape is
 * persistence-ready: swapping in zustand/middleware `persist` later would be a
 * one-line change.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Playlist, Song } from '@/types';

interface LibraryState {
  likedSongs: Song[];
  playlists: Playlist[];

  // Liked
  isLiked: (songId: string) => boolean;
  toggleLike: (song: Song) => void;

  // Playlists
  createPlaylist: (name: string) => Playlist;
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, name: string) => void;
  updatePlaylistDescription: (playlistId: string, description: string) => void;
  addToPlaylist: (playlistId: string, song: Song) => void;
  removeFromPlaylist: (playlistId: string, songId: string) => void;
  movePlaylistSong: (playlistId: string, fromIndex: number, toIndex: number) => void;
}

let playlistCounter = 0;
function nextPlaylistId(existing: Playlist[]): string {
  // Avoid Date.now()/Math.random() collisions across rapid calls.
  playlistCounter += 1;
  return `pl_${existing.length}_${playlistCounter}`;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
  likedSongs: [],
  playlists: [],

  isLiked: (songId) => get().likedSongs.some((s) => s.id === songId),

  toggleLike: (song) =>
    set((state) => {
      const exists = state.likedSongs.some((s) => s.id === song.id);
      return {
        likedSongs: exists
          ? state.likedSongs.filter((s) => s.id !== song.id)
          : [song, ...state.likedSongs],
      };
    }),

  createPlaylist: (name) => {
    const trimmed = name.trim();
    const playlist: Playlist = {
      id: nextPlaylistId(get().playlists),
      name: trimmed.length > 0 ? trimmed : 'New Playlist',
      description: '',
      songs: [],
      createdAt: get().playlists.length,
    };
    set((state) => ({ playlists: [playlist, ...state.playlists] }));
    return playlist;
  },

  deletePlaylist: (playlistId) =>
    set((state) => ({ playlists: state.playlists.filter((p) => p.id !== playlistId) })),

  renamePlaylist: (playlistId, name) =>
    set((state) => ({
      playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, name: name.trim() || p.name } : p)),
    })),

  updatePlaylistDescription: (playlistId, description) =>
    set((state) => ({
      playlists: state.playlists.map((p) => (p.id === playlistId ? { ...p, description } : p)),
    })),

  addToPlaylist: (playlistId, song) =>
    set((state) => ({
      playlists: state.playlists.map((p) =>
        p.id === playlistId && !p.songs.some((s) => s.id === song.id)
          ? { ...p, songs: [...p.songs, song] }
          : p,
      ),
    })),

  removeFromPlaylist: (playlistId, songId) =>
    set((state) => ({
      playlists: state.playlists.map((p) =>
        p.id === playlistId ? { ...p, songs: p.songs.filter((s) => s.id !== songId) } : p,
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
      partialize: (state) => ({ likedSongs: state.likedSongs, playlists: state.playlists }),
    },
  ),
);
