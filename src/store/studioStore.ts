import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { Appearance, Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { albums as seededAlbums, artists as seededArtists, type Album, type Artist } from '@/data/musicLibrary';
import { applyTheme, colors, type ThemeMode } from '@/design/tokens';
import type { Quality } from '@/sources/types';

export interface StudioProfile {
  username: string;
  avatarSeed: string;
}

export interface StudioSettings {
  /** Keep playing recommendations after the queue ends. */
  autoplay: boolean;
  /** Show song covers where the vinyl disc would be. */
  showPoster: boolean;
  /** The dark theme. */
  darkMode: boolean;
  /** Audio quality for playback, and for saved downloads. */
  streamQuality: Quality;
  downloadQuality: Quality;
}

interface StudioState {
  profile: StudioProfile;
  settings: StudioSettings;
  searchHistory: string[];
  likedAlbums: string[];
  albums: Album[];
  artists: Artist[];

  updateProfile: (username: string) => void;
  toggleAutoplay: () => void;
  togglePoster: () => void;
  toggleDarkMode: () => void;
  setQuality: (key: 'streamQuality' | 'downloadQuality', quality: Quality) => void;
  pushSearchHistory: (term: string) => void;
  clearSearchHistory: () => void;
  toggleAlbumLike: (albumId: string) => void;
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set) => ({
      profile: { username: 'Witkins Listener', avatarSeed: 'WL' },
      settings: { autoplay: true, showPoster: true, darkMode: false, streamQuality: 'high', downloadQuality: 'high' },
      searchHistory: [],
      likedAlbums: ['album-quiet-hours'],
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

      toggleDarkMode: () => set((state) => ({ settings: { ...state.settings, darkMode: !state.settings.darkMode } })),

      setQuality: (key, quality) => set((state) => ({ settings: { ...state.settings, [key]: quality } })),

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
    }),
    {
      name: 'witkin-studio',
      // Posters became the default in version 1: earlier installs saved "off" without choosing it.
      version: 1,
      migrate: (persisted, version) => {
        const saved = persisted as { settings?: Partial<StudioSettings> } | undefined;
        if (version < 1) delete saved?.settings?.showPoster;
        return saved;
      },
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
            darkMode: saved?.settings?.darkMode ?? current.settings.darkMode,
            streamQuality: saved?.settings?.streamQuality ?? current.settings.streamQuality,
            downloadQuality: saved?.settings?.downloadQuality ?? current.settings.downloadQuality,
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

// The first subscriber, so the palette has changed before anything redraws.
function showTheme(dark: boolean) {
  const mode: ThemeMode = dark ? 'dark' : 'light';
  applyTheme(mode);
  if (Platform.OS === 'web') return;
  // The keyboard, system dialogs and the window behind the app follow too.
  Appearance.setColorScheme(mode);
  void SystemUI.setBackgroundColorAsync(colors.canvas);
}
useStudioStore.subscribe((state, before) => {
  if (state.settings.darkMode !== before.settings.darkMode) showTheme(state.settings.darkMode);
});
