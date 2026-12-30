import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { albums as seededAlbums, artists as seededArtists, type Album, type Artist } from '@/data/musicLibrary';

export interface StudioProfile {
  username: string;
  avatarSeed: string;
}

export interface StudioSettings {
  /** Keep playing recommendations after the queue ends. */
  autoplay: boolean;
  /** Show song covers where the vinyl disc would be. */
  showPoster: boolean;
}

interface StudioState {
  profile: StudioProfile;
  settings: StudioSettings;
  searchHistory: string[];
  likedAlbums: string[];
  followedArtists: string[];
  albums: Album[];
  artists: Artist[];

  updateProfile: (username: string) => void;
  toggleAutoplay: () => void;
  togglePoster: () => void;
  pushSearchHistory: (term: string) => void;
  clearSearchHistory: () => void;
  toggleAlbumLike: (albumId: string) => void;
  toggleArtistFollow: (artistId: string) => void;
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set) => ({
      profile: { username: 'Witkin Listener', avatarSeed: 'WL' },
      settings: { autoplay: true, showPoster: false },
      searchHistory: ['lofi sunrise', 'late night drive', 'acoustic session'],
      likedAlbums: ['album-quiet-hours'],
      followedArtists: ['artist-ludovico-einaudi', 'artist-avicii'],
      albums: seededAlbums,
      artists: seededArtists,

      updateProfile: (username) =>
        set((state) => {
          const name = username.trim();
          if (!name) return state;
          const initials = name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
          return { profile: { username: name, avatarSeed: initials } };
        }),

      toggleAutoplay: () => set((state) => ({ settings: { ...state.settings, autoplay: !state.settings.autoplay } })),

      togglePoster: () => set((state) => ({ settings: { ...state.settings, showPoster: !state.settings.showPoster } })),

      pushSearchHistory: (term) =>
        set((state) => {
          const trimmed = term.trim();
          if (!trimmed) return state;
          const next = [trimmed, ...state.searchHistory.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())];
          return { searchHistory: next.slice(0, 8) };
        }),

      clearSearchHistory: () => set({ searchHistory: [] }),

      toggleAlbumLike: (albumId) =>
        set((state) => ({
          likedAlbums: state.likedAlbums.includes(albumId)
            ? state.likedAlbums.filter((id) => id !== albumId)
            : [albumId, ...state.likedAlbums],
        })),

      toggleArtistFollow: (artistId) =>
        set((state) => ({
          followedArtists: state.followedArtists.includes(artistId)
            ? state.followedArtists.filter((id) => id !== artistId)
            : [artistId, ...state.followedArtists],
        })),
    }),
    {
      name: 'witkin-studio',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ settings: state.settings, profile: state.profile }),
      // Read only the known fields, so settings saved by older versions are dropped.
      merge: (persisted, current) => {
        const saved = persisted as { settings?: Partial<StudioSettings>; profile?: Partial<StudioProfile> } | undefined;
        return {
          ...current,
          settings: {
            autoplay: saved?.settings?.autoplay ?? current.settings.autoplay,
            showPoster: saved?.settings?.showPoster ?? current.settings.showPoster,
          },
          profile: {
            username: saved?.profile?.username ?? current.profile.username,
            avatarSeed: saved?.profile?.avatarSeed ?? current.profile.avatarSeed,
          },
        };
      },
    },
  ),
);
