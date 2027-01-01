/**
 * importStore - the playlist import in progress. It lives here and not in its
 * dialog, so it carries on in the island after the dialog has left.
 */

import { create } from 'zustand';

import { toSong } from '@/api/youtube';
import { importPlaylist, type ImportKind } from '@/sources/playlistImport';
import { busy } from '@/store/busyStore';
import { useLibraryStore } from '@/store/libraryStore';
import { toast } from '@/store/toastStore';

interface ImportState {
  kind: ImportKind | null;
  status: string | null;
  error: string | null;
  result: { id: string; message: string } | null;
  /** True once the dialog has left the import to the island. */
  tucked: boolean;
  start: (kind: ImportKind, link: string) => Promise<void>;
  tuck: () => void;
  /** Stops a running import and clears what the last one left. */
  reset: () => void;
}

let running: AbortController | null = null;

const idle = { kind: null, status: null, error: null, result: null, tucked: false };

export const useImportStore = create<ImportState>((set, get) => ({
  ...idle,

  start: async (kind, link) => {
    // One tap can call this twice before the screen has redrawn.
    if (!link.trim()) return;
    if (running) {
      if (get().kind !== kind) toast.info('Another import is still running.');
      return;
    }
    const controller = new AbortController();
    running = controller;
    set({ ...idle, kind, status: 'Reading the playlist…' });
    busy.set('import', 'Reading');
    try {
      const imported = await importPlaylist(
        kind,
        link,
        (done, total) => {
          if (controller.signal.aborted) return;
          set({ status: total ? `Finding songs: ${done} of ${total}` : `Reading songs: ${done}` });
          busy.set('import', total ? `${done}/${total}` : `${done}`, total ? done / total : null);
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!imported.tracks.length) {
        throw new Error(
          imported.youtubeBlocked
            ? 'YouTube is refusing searches from your network for now. Try again later.'
            : 'None of the songs could be found.',
        );
      }

      const playlist = useLibraryStore.getState().addPlaylist(imported.name, imported.tracks.map(toSong), imported.missing);
      // The library is full; it has already said so.
      if (!playlist) return set(idle);
      const count = playlist.songs.length;
      let message = `Added ${count} of ${imported.total} songs to "${playlist.name}".`;
      if (imported.missing?.length) {
        message += ` ${imported.missing.length} could not be found; they are greyed out at the end of the playlist.`;
      }
      if (count < new Set(imported.tracks.map((t) => toSong(t).id)).size) message += ' Your library is full, so some were left out.';
      if (imported.truncated) message += ' The playlist is longer than what could be read.';
      if (imported.youtubeBlocked) {
        message += ' YouTube is refusing searches for now, so some songs are missing. Import again later for the rest.';
      }
      if (get().tucked) {
        toast.info(message);
        set(idle);
      } else {
        set({ status: null, result: { id: playlist.id, message } });
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      const error = e instanceof Error ? e.message : 'Import failed. Try again.';
      if (get().tucked) {
        toast.error(error);
        set(idle);
      } else {
        set({ status: null, error });
      }
    } finally {
      if (running === controller) {
        running = null;
        busy.done('import');
      }
    }
  },

  tuck: () => set({ tucked: true }),

  reset: () => {
    running?.abort();
    running = null;
    busy.done('import');
    set(idle);
  },
}));
