import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { albums as seededAlbums, artists as seededArtists, type Album, type Artist, type Device } from '@/data/musicLibrary';

export type AudioQuality = 'Low' | 'Normal' | 'High' | 'Very High' | 'Lossless';
export type EqualizerPreset = 'Flat' | 'Bass Boost' | 'Treble Boost' | 'Podcast' | 'Vocal';

export interface StudioProfile {
  username: string;
  bio: string;
  country: string;
  publicProfile: boolean;
  avatarSeed: string;
  youtubeApiKey: string;
}

export interface StudioSettings {
  playbackRate: 0.75 | 1 | 1.25 | 1.5;
  quality: AudioQuality;
  equalizer: EqualizerPreset;
  crossfade: boolean;
  smartFade: boolean;
  gapless: boolean;
  /** Spotify-style Autoplay â€” keep playing recommendations after the queue ends. Persisted. */
  autoplay: boolean;
  normalizeVolume: boolean;
  monoAudio: boolean;
  spatialAudio: boolean;
  downloadsEnabled: boolean;
  offlineMode: boolean;
  aiDj: boolean;
  voiceSearch: boolean;
  moodPlaylists: boolean;
  collabPlaylists: boolean;
  sharedListening: boolean;
}

interface StudioState {
  profile: StudioProfile;
  settings: StudioSettings;
  searchHistory: string[];
  likedAlbums: string[];
  followedArtists: string[];
  devices: Device[];
  albums: Album[];
  artists: Artist[];
  notifications: { releases: boolean; artistUpdates: boolean; playlistUpdates: boolean; downloadComplete: boolean };

  updateProfile: (patch: Partial<StudioProfile>) => void;
  toggleSetting: <K extends keyof StudioSettings>(key: K) => void;
  setPlaybackRate: (rate: StudioSettings['playbackRate']) => void;
  setQuality: (quality: AudioQuality) => void;
  setEqualizer: (preset: EqualizerPreset) => void;
  pushSearchHistory: (term: string) => void;
  clearSearchHistory: () => void;
  toggleAlbumLike: (albumId: string) => void;
  toggleArtistFollow: (artistId: string) => void;
  transferPlayback: (deviceId: string) => void;
  toggleNotification: (key: keyof StudioState['notifications']) => void;
}

const initialDevices: Device[] = [
  { id: 'device-phone', name: 'Elliotâ€™s iPhone', kind: 'phone', status: 'active' },
  { id: 'device-tablet', name: 'Studio Tablet', kind: 'tablet', status: 'available' },
  { id: 'device-laptop', name: 'Desk Laptop', kind: 'laptop', status: 'paused' },
  { id: 'device-speaker', name: 'Living Room Speaker', kind: 'speaker', status: 'available' },
  { id: 'device-car', name: 'Car Bluetooth', kind: 'car', status: 'available' },
];

export const useStudioStore = create<StudioState>()(
  persist(
    (set, get) => ({
      profile: {
        username: 'Witkin Listener',
        bio: 'Editorial playlists, quiet focus, and late-night radio.',
        country: 'Bangladesh',
        publicProfile: true,
        avatarSeed: 'WL',
        youtubeApiKey: '',
      },
      settings: {
        playbackRate: 1,
        quality: 'Very High',
        equalizer: 'Flat',
        crossfade: true,
        smartFade: true,
        gapless: true,
        autoplay: true,
        normalizeVolume: false,
        monoAudio: false,
        spatialAudio: true,
        downloadsEnabled: true,
        offlineMode: false,
        aiDj: false,
        voiceSearch: true,
        moodPlaylists: true,
        collabPlaylists: false,
        sharedListening: false,
      },
      searchHistory: ['lofi sunrise', 'late night drive', 'acoustic session'],
      likedAlbums: ['album-quiet-hours'],
      followedArtists: ['artist-ludovico-einaudi', 'artist-avicii'],
      devices: initialDevices,
      albums: seededAlbums,
      artists: seededArtists,
      notifications: {
        releases: true,
        artistUpdates: true,
        playlistUpdates: true,
        downloadComplete: true,
      },

      updateProfile: (patch) => set((state) => ({ profile: { ...state.profile, ...patch } })),

      toggleSetting: (key) =>
        set((state) => {
          const value = state.settings[key];
          if (typeof value !== 'boolean') return state;
          return { settings: { ...state.settings, [key]: !value } };
        }),

      setPlaybackRate: (rate) => set((state) => ({ settings: { ...state.settings, playbackRate: rate } })),
      setQuality: (quality) => set((state) => ({ settings: { ...state.settings, quality } })),
      setEqualizer: (equalizer) => set((state) => ({ settings: { ...state.settings, equalizer } })),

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

      transferPlayback: (deviceId) =>
        set((state) => ({
          devices: state.devices.map((device) => ({
            ...device,
            status: device.id === deviceId ? 'active' : device.status === 'active' ? 'paused' : device.status,
          })),
        })),

      toggleNotification: (key) =>
        set((state) => ({ notifications: { ...state.notifications, [key]: !state.notifications[key] } })),
    }),
    {
      name: 'witkin-studio',
      storage: createJSONStorage(() => AsyncStorage),
      // Persist the autoplay toggle and the user-owned YouTube API key.
      partialize: (state) => ({
        settings: { autoplay: state.settings.autoplay },
        profile: { youtubeApiKey: state.profile.youtubeApiKey },
      }),
      // Deep-merge persisted settings/profile over defaults â€” the default
      // shallow merge would replace whole objects and wipe unpersisted keys.
      merge: (persisted, current) => {
        const p = persisted as { settings?: Partial<StudioSettings>; profile?: Partial<StudioProfile> } | undefined;
        return {
          ...current,
          settings: { ...current.settings, ...(p?.settings ?? {}) },
          profile: { ...current.profile, ...(p?.profile ?? {}) },
        };
      },
    },
  ),
);
