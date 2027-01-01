/**
 * cloudStateStore — keeps `user_state` in step with this phone.
 *
 * The first sync for an account on a phone (a new install, or another listener)
 * takes what the account has. After that the phone is the source, and only the
 * parts whose contents differ from what was last sent are written, together in
 * one request.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { applyParts, onPartsChanged, resetParts, snapshot, type Part, type Parts } from '@/lib/cloudState';
import { isDesktop } from '@/desktop/bridge';
import { supabase } from '@/lib/supabase';
import { useDownloadStore } from '@/store/downloadStore';
import { useEqualizerStore } from '@/store/equalizerStore';
import { DOWNLOADED_PLAYLIST_ID, useLibraryStore } from '@/store/libraryStore';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import type { Song } from '@/types';

/** Soon after a change, and now and then for the listening time. */
const SOON_MS = 5000;
const EVERY_MS = 5 * 60 * 1000;

/**
 * Parts the Windows app leaves to the phone: it would write its own downloads,
 * equalizer and listening time over the phone's.
 */
const PHONE_ONLY: Part[] = isDesktop ? ['downloads', 'equalizer', 'settings', 'stats'] : [];

interface CloudState {
  /** Whose state is on this phone. */
  user: string | null;
  /** A short print of each part as last sent. */
  sent: Partial<Record<Part, string>>;
  /** Songs that were downloaded before a reinstall. */
  downloads: Song[];
  ask: boolean;
  downloadAgain: () => Promise<void>;
  notNow: () => void;
}

export const useCloudStateStore = create<CloudState>()(
  persist(
    (set, get) => ({
      user: null,
      sent: {},
      downloads: [],
      ask: false,
      downloadAgain: async () => {
        const songs = get().downloads;
        set({ ask: false });
        await useDownloadStore.getState().downloadPlaylist(DOWNLOADED_PLAYLIST_ID, songs);
        const { records } = useDownloadStore.getState();
        set((s) => ({ downloads: s.downloads.filter((song) => !records[song.id]) }));
      },
      notNow: () => set({ ask: false }),
    }),
    {
      name: 'witkin-cloud-state',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ user: s.user, sent: s.sent, downloads: s.downloads, ask: s.ask }),
    },
  ),
);

/** Length and FNV-1a: enough to tell whether a part has changed. */
function print(value: unknown): string {
  const text = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}:${hash >>> 0}`;
}

const prints = (parts: Parts, keys: string[]) =>
  Object.fromEntries(keys.map((key) => [key, print(parts[key as Part])]));

async function run(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return false;

  if (useCloudStateStore.getState().user !== user.id) {
    const saved = await supabase.from('user_state').select('key, value');
    if (saved.error) throw saved.error;
    const parts = Object.fromEntries(saved.data.map((row) => [row.key, row.value])) as Partial<Parts>;
    // Someone else used this phone before: nothing of theirs comes along.
    if (useCloudStateStore.getState().user !== null) resetParts();
    if (isDesktop) {
      delete parts.downloads;
      delete parts.equalizer;
      // Signing in must not stop the song that is on.
      if (usePlayerStore.getState().isPlaying) {
        delete parts.queue;
        delete parts.playing;
      }
    }
    applyParts(parts);
    const songs: Song[] = parts.downloads?.songs ?? [];
    const { records } = useDownloadStore.getState();
    const missing = songs.filter((song) => !records[song.id]);
    useCloudStateStore.setState({ downloads: missing, ask: missing.length > 0 });
    useCloudStateStore.setState({ user: user.id, sent: prints(snapshot(missing), Object.keys(parts)) });
  }

  const { sent, downloads } = useCloudStateStore.getState();
  const parts = snapshot(downloads);
  const now = prints(parts, Object.keys(parts));
  const changed = (Object.keys(parts) as Part[]).filter((key) => !PHONE_ONLY.includes(key) && now[key] !== sent[key]);
  if (!changed.length) return true;

  const { error } = await supabase
    .from('user_state')
    .upsert(changed.map((key) => ({ user_id: user.id, key, value: parts[key] })));
  if (error) throw error;
  useCloudStateStore.setState((s) => ({ sent: { ...s.sent, ...prints(parts, changed) } }));
  return true;
}

let queue: Promise<boolean> = Promise.resolve(true);

/** One at a time. False when it could not be saved. */
export function syncState(): Promise<boolean> {
  queue = queue.then(() =>
    run().catch((error) => {
      console.warn('State sync failed', error);
      return false;
    }),
  );
  return queue;
}

const hydrated = (store: { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } }) =>
  new Promise<void>((resolve) => {
    if (store.persist.hasHydrated()) return resolve();
    const stop = store.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });

/** Every saved store is read before anything is compared or sent. */
export async function startStateSync(): Promise<void> {
  await Promise.all(
    [useCloudStateStore, usePlayerStore, useListeningStore, useStudioStore, useEqualizerStore, useLibraryStore, useDownloadStore].map(
      (store) => hydrated(store),
    ),
  );
  let timer: ReturnType<typeof setTimeout> | null = null;
  onPartsChanged(() => {
    timer ??= setTimeout(() => {
      timer = null;
      void syncState();
    }, SOON_MS);
  });
  setInterval(() => void syncState(), EVERY_MS);
  // Leaving the app is the last chance before it may be removed.
  AppState.addEventListener('change', () => void syncState());
  void syncState();
}
