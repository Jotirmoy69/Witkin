import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useLibraryStore } from '@/store/libraryStore';
import { toast } from '@/store/toastStore';
import { resolveYouTubeAudioUrl } from '@/api/youtube';
import type { Song } from '@/types';

export type DownloadStatus = 'idle' | 'downloading' | 'downloaded' | 'error';

export interface DownloadRecord {
  songId: string;
  uri: string;
  bytes: number;
  downloadedAt: number;
}

interface ActiveDownload {
  songId: string;
  bytesWritten: number;
  totalBytes: number;
}

interface DownloadState {
  records: Record<string, DownloadRecord>;
  active: Record<string, ActiveDownload>;
  downloadSong: (song: Song) => Promise<void>;
  getSongStatus: (song: Song) => DownloadStatus;
  getLocalSong: (song: Song) => Song;
  overallProgress: () => number;
}

const DOWNLOAD_DIR = 'downloads';

function extensionFromUrl(url: string): string {
  const clean = url.split('?')[0]?.toLowerCase() ?? '';
  return clean.endsWith('.m4a') ? 'm4a' : 'mp3';
}

function safeFileName(song: Song, extension: string): string {
  const base = `${song.artist}-${song.title}-${song.id}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return `${base || song.id}.${extension}`;
}

export const useDownloadStore = create<DownloadState>()(
  persist(
    (set, get) => ({
      records: {},
      active: {},

      downloadSong: async (song) => {
        if (get().records[song.id]) {
          toast.info('Already downloaded.');
          return;
        }
        if (get().active[song.id]) return;
        let sourceUrl: string | undefined = song.audioUrl;
        if (!sourceUrl) {
          toast.info('Resolving MP3 source...');
          const resolved = await resolveYouTubeAudioUrl(song.id);
          if (!resolved) {
            toast.error('No audio source configured. Set EXPO_PUBLIC_RAPIDAPI_KEY.');
            return;
          }
          sourceUrl = resolved;
        }

        const destination = new Directory(Paths.document, DOWNLOAD_DIR);
        destination.create({ idempotent: true, intermediates: true });

        const file = new File(destination, safeFileName(song, extensionFromUrl(sourceUrl)));
        set((state) => ({
          active: {
            ...state.active,
            [song.id]: { songId: song.id, bytesWritten: 0, totalBytes: 0 },
          },
        }));

        try {
          const task = File.createDownloadTask(sourceUrl, file, {
            onProgress: ({ bytesWritten, totalBytes }) => {
              set((state) => ({
                active: {
                  ...state.active,
                  [song.id]: { songId: song.id, bytesWritten, totalBytes: Math.max(0, totalBytes) },
                },
              }));
            },
          });

          const output = await task.downloadAsync();
          if (!output) throw new Error('Download was canceled.');
          const localSong: Song = { ...song, localUri: output.uri };
          useLibraryStore.getState().addToDownloaded(localSong);

          set((state) => {
            const nextActive = { ...state.active };
            delete nextActive[song.id];
            return {
              active: nextActive,
              records: {
                ...state.records,
                [song.id]: {
                  songId: song.id,
                  uri: output.uri,
                  bytes: output.size ?? state.active[song.id]?.bytesWritten ?? 0,
                  downloadedAt: Date.now(),
                },
              },
            };
          });
          toast.info('Saved to downloaded.');
        } catch {
          set((state) => {
            const nextActive = { ...state.active };
            delete nextActive[song.id];
            return { active: nextActive };
          });
          toast.error('Download failed. Check the connection and try again.');
        }
      },

      getSongStatus: (song) => {
        if (get().active[song.id]) return 'downloading';
        if (get().records[song.id] || song.localUri) return 'downloaded';
        return 'idle';
      },

      getLocalSong: (song) => {
        const uri = get().records[song.id]?.uri ?? song.localUri;
        return uri ? { ...song, localUri: uri } : song;
      },

      overallProgress: () => {
        const active = Object.values(get().active);
        if (active.length > 0) {
          const total = active.reduce((sum, item) => sum + item.totalBytes, 0);
          const written = active.reduce((sum, item) => sum + item.bytesWritten, 0);
          return total > 0 ? Math.max(0, Math.min(1, written / total)) : 0.08;
        }
        return Object.keys(get().records).length > 0 ? 1 : 0;
      },
    }),
    {
      name: 'witkin-downloads',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ records: state.records }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<DownloadState> | undefined;
        return {
          ...current,
          records: saved?.records ?? current.records,
          active: {},
        };
      },
    },
  ),
);