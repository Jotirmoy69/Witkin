import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { loadLyrics } from '@/hooks/useLyrics';
import { useLibraryStore } from '@/store/libraryStore';
import { savedJson } from '@/store/savedJson';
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

export interface DownloadRun {
  ids: string[];
  /** True for a song that arrived, false for one that failed. */
  ended: Record<string, boolean>;
}

interface DownloadState {
  records: Record<string, DownloadRecord>;
  active: Record<string, ActiveDownload>;
  /** Playlists being downloaded right now. */
  batches: Record<string, boolean>;
  /** What the island is counting: the songs asked for, and how each one ended. */
  run: DownloadRun | null;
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
/** How long the island keeps showing the finished count. */
const RUN_LINGER_MS = 2000;

const isOver = (run: DownloadRun) => run.ids.every((id) => id in run.ended);

/** Adds songs to the run on show, starting a fresh count once the last one is over. */
function queued(run: DownloadRun | null, ids: string[]): DownloadRun {
  const base = run && !isOver(run) ? run : { ids: [], ended: {} };
  const ended: Record<string, boolean> = { ...base.ended };
  for (const id of ids) delete ended[id];
  return { ids: [...new Set([...base.ids, ...ids])], ended };
}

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
async function saveDownload(song: Song, onProgress: (fraction: number) => void): Promise<File> {
  const directory = new Directory(Paths.document, DOWNLOAD_DIR);
  directory.create({ idempotent: true, intermediates: true });
  const file = new File(directory, safeFileName(song, 'm4a'));
  if (file.exists) return file;
  const saved = song.localUri ? savedUri(song.localUri) : null;
  const quality = useStudioStore.getState().settings.downloadQuality;
  if (song.source === 'jiosaavn') {
    return File.downloadFileAsync(saved ?? (await streamUrl(song, quality)), file, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) onProgress(bytesWritten / totalBytes);
      },
    });
  }
  await new File(saved ?? (await cacheAudio(song, quality, onProgress))).copy(file);
  return file;
}

export const useDownloadStore = create<DownloadState>()(
  persist(
    (set, get) => {
      const end = (id: string, ok: boolean) => {
        const run = get().run;
        if (!run?.ids.includes(id)) return;
        const next = { ids: run.ids, ended: { ...run.ended, [id]: ok } };
        set({ run: next });
        if (isOver(next)) setTimeout(() => get().run === next && set({ run: null }), RUN_LINGER_MS);
      };

      return {
      records: {},
      active: {},
      batches: {},
      run: null,

      downloadPlaylist: async (playlistId, songs) => {
        if (get().batches[playlistId]) return;
        const missing = songs.filter((song) => song.source !== 'local' && !get().records[song.id]);
        if (missing.length === 0) return;
        set((state) => ({
          batches: { ...state.batches, [playlistId]: true },
          run: queued(state.run, missing.map((song) => song.id)),
        }));
        try {
          for (const song of missing) {
            // One tapped on its own in the meantime is already here.
            if (!get().records[song.id]) await get().downloadSong(song, true);
            if (!get().active[song.id]) end(song.id, !!get().records[song.id]);
          }
        } finally {
          set((state) => {
            const batches = { ...state.batches };
            delete batches[playlistId];
            return { batches };
          });
        }
        const failed = missing.filter((song) => !get().records[song.id]).length;
        if (failed > 0) toast.error(`${failed} of ${missing.length} songs did not download. Tap Download to retry.`);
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
        set((state) => ({
          active: { ...state.active, [song.id]: { songId: song.id, bytesWritten: 0, totalBytes: 0 } },
          run: quiet ? state.run : queued(state.run, [song.id]),
        }));
        let shown = 0;
        const onProgress = (fraction: number) => {
          // Enough steps to look smooth without redrawing on every packet.
          if (fraction - shown < 0.02 && fraction < 1) return;
          shown = fraction;
          set((state) =>
            state.active[song.id]
              ? { active: { ...state.active, [song.id]: { songId: song.id, bytesWritten: fraction, totalBytes: 1 } } }
              : state,
          );
        };

        try {
          const output = await saveDownload(song, onProgress);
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
          end(song.id, true);
        } catch {
          set((state) => {
            const nextActive = { ...state.active };
            delete nextActive[song.id];
            return { active: nextActive };
          });
          end(song.id, false);
          if (!quiet) toast.error('Download failed. Check the connection and try again.');
        }
      },

      shareDownloads: async (songs) => {
        // Only Android has such a folder.
        if (Platform.OS !== 'android') return;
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
      };
    },
    {
      name: 'witkin-downloads',
      // The progress of a download is not saved.
      storage: savedJson(500),
      partialize: (state) => ({ records: state.records }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<DownloadState> | undefined;
        return {
          ...current,
          records: saved?.records ?? current.records,
          active: {},
          batches: {},
          run: null,
        };
      },
    },
  ),
);