import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { loadLyrics } from '@/hooks/useLyrics';
import { useLibraryStore } from '@/store/libraryStore';
import { useStudioStore } from '@/store/studioStore';
import { toast } from '@/store/toastStore';
import { cacheAudio, streamUrl } from '@/lib/audioCache';
import { addToPhoneLibrary } from '@/lib/phoneLibrary';
import { savedUri } from '@/lib/savedUri';
import type { Song } from '@/types';

export type DownloadStatus = 'idle' | 'downloading' | 'downloaded' | 'error';

export interface DownloadRecord {
  songId: string;
  uri: string;
  bytes: number;
  downloadedAt: number;
  /** True once a copy is in the phone's Music folder. */
  inPhoneLibrary?: boolean;
}

interface ActiveDownload {
  songId: string;
  bytesWritten: number;
  totalBytes: number;
}

interface DownloadState {
  records: Record<string, DownloadRecord>;
  active: Record<string, ActiveDownload>;
  /** Playlists being downloaded right now. */
  batches: Record<string, boolean>;
  downloadSong: (song: Song, quiet?: boolean) => Promise<void>;
  /** Downloads, one after another, every song not yet on the phone. */
  downloadPlaylist: (playlistId: string, songs: Song[]) => Promise<void>;
  /** Adds earlier downloads that are not in the phone's Music folder yet. */
  shareDownloads: (songs: Song[]) => Promise<void>;
  getSongStatus: (song: Song) => DownloadStatus;
  getLocalSong: (song: Song) => Song;
  overallProgress: () => number;
}

const DOWNLOAD_DIR = 'downloads';

/** How many of these songs can be played without a connection. */
export function downloadedCount(songs: Song[], records: Record<string, DownloadRecord>): number {
  return songs.filter((song) => song.source === 'local' || records[song.id]).length;
}

function safeFileName(song: Song, extension: string): string {
  const base = `${song.artist}-${song.title}-${song.id}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return `${base || song.id}.${extension}`;
}

/** Copies a song's audio into the documents folder, where it is kept. */
async function saveDownload(song: Song): Promise<File> {
  const directory = new Directory(Paths.document, DOWNLOAD_DIR);
  directory.create({ idempotent: true, intermediates: true });
  const file = new File(directory, safeFileName(song, 'm4a'));
  if (file.exists) return file;
  const saved = song.localUri ? savedUri(song.localUri) : null;
  const quality = useStudioStore.getState().settings.downloadQuality;
  if (song.source === 'jiosaavn') {
    return File.downloadFileAsync(saved ?? (await streamUrl(song, quality)), file);
  }
  await new File(saved ?? (await cacheAudio(song, quality))).copy(file);
  return file;
}

export const useDownloadStore = create<DownloadState>()(
  persist(
    (set, get) => ({
      records: {},
      active: {},
      batches: {},

      downloadPlaylist: async (playlistId, songs) => {
        if (get().batches[playlistId]) return;
        const missing = songs.filter((song) => song.source !== 'local' && !get().records[song.id]);
        if (missing.length === 0) return;
        set((state) => ({ batches: { ...state.batches, [playlistId]: true } }));
        toast.info(`Downloading ${missing.length} ${missing.length === 1 ? 'song' : 'songs'}...`);
        try {
          for (const song of missing) await get().downloadSong(song, true);
        } finally {
          set((state) => {
            const batches = { ...state.batches };
            delete batches[playlistId];
            return { batches };
          });
        }
        const failed = missing.filter((song) => !get().records[song.id]).length;
        if (failed > 0) toast.error(`${failed} of ${missing.length} songs did not download. Tap Download to retry.`);
        else toast.info('Playlist downloaded.');
      },

      downloadSong: async (song, quiet = false) => {
        if (song.source === 'local') {
          toast.info('This song is already on your phone.');
          return;
        }
        if (get().records[song.id]) {
          toast.info('Already downloaded.');
          return;
        }
        if (get().active[song.id]) return;
        if (!quiet) toast.info('Downloading...');
        set((state) => ({
          active: { ...state.active, [song.id]: { songId: song.id, bytesWritten: 0, totalBytes: 0 } },
        }));

        try {
          const output = await saveDownload(song);
          const inPhoneLibrary = await addToPhoneLibrary(song, output);
          const localSong: Song = { ...song, localUri: output.uri };
          useLibraryStore.getState().addToDownloaded(localSong);
          // Kept for offline; a song without lyrics is still a good download.
          void loadLyrics(song).catch(() => {});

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
                  inPhoneLibrary,
                },
              },
            };
          });
          if (quiet) return;
          toast.info(
            inPhoneLibrary
              ? 'Downloaded. Your other music players can find it too.'
              : 'Downloaded. Find it in Library, under "downloaded".',
          );
        } catch {
          set((state) => {
            const nextActive = { ...state.active };
            delete nextActive[song.id];
            return { active: nextActive };
          });
          if (!quiet) toast.error('Download failed. Check the connection and try again.');
        }
      },

      shareDownloads: async (songs) => {
        for (const song of songs) {
          const record = get().records[song.id];
          if (!record || record.inPhoneLibrary) continue;
          const file = new File(record.uri);
          if (!file.exists || !(await addToPhoneLibrary(song, file))) continue;
          set((state) => ({
            records: { ...state.records, [song.id]: { ...record, inPhoneLibrary: true } },
          }));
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
          batches: {},
        };
      },
    },
  ),
);