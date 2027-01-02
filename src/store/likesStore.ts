/**
 * likesStore — the songs and artists the listener has hearted. Kept apart from
 * libraryStore, so playlists (and the protected downloaded one) stay untouched.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Song } from '@/types';

/** Enough of an artist to list it without looking it up again. */
export interface LikedArtist {
  id: string;
  name: string;
  image: string;
}

interface LikesState {
  /** Newest first, until they are dragged into another order. */
  songs: Song[];
  /** Newest first. */
  artists: LikedArtist[];
  toggleSong: (song: Song) => void;
  toggleArtist: (artist: LikedArtist) => void;
  moveSong: (songId: string, to: number) => void;
}

export const useLikesStore = create<LikesState>()(
  persist(
    (set) => ({
      songs: [],
      artists: [],

      toggleSong: (song) =>
        set((state) => ({
          songs: state.songs.some((s) => s.id === song.id)
            ? state.songs.filter((s) => s.id !== song.id)
            : // A Smart Shuffle pick that gets liked is the listener's own now.
              [{ ...song, suggested: undefined }, ...state.songs],
        })),

      toggleArtist: ({ id, name, image }) =>
        set((state) => ({
          artists: state.artists.some((a) => a.id === id)
            ? state.artists.filter((a) => a.id !== id)
            : [{ id, name, image }, ...state.artists],
        })),

      moveSong: (songId, to) =>
        set((state) => {
          const songs = [...state.songs];
          const from = songs.findIndex((s) => s.id === songId);
          const place = Math.max(0, Math.min(to, songs.length - 1));
          if (from < 0 || from === place) return state;
          const [song] = songs.splice(from, 1);
          songs.splice(place, 0, song);
          return { songs };
        }),
    }),
    {
      name: 'witkin-likes',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ songs: state.songs, artists: state.artists }),
    },
  ),
);
