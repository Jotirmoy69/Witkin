/** Once per launch, puts earlier downloads into the phone's Music folder. */

import { useEffect } from 'react';

import { useDownloadStore } from '@/store/downloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { appSettled } from '@/store/settled';

type Persisted = { persist: { hasHydrated: () => boolean; onFinishHydration: (done: () => void) => () => void } };

/** Resolves once a store has read its saved data. */
const hydrated = (store: Persisted) =>
  new Promise<void>((resolve) => {
    if (store.persist.hasHydrated()) resolve();
    else store.persist.onFinishHydration(() => resolve());
  });

export function useShareDownloads() {
  useEffect(() => {
    void Promise.all([appSettled(), hydrated(useDownloadStore), hydrated(useLibraryStore)]).then(() => {
      const songs = useLibraryStore.getState().playlists.flatMap((playlist) => playlist.songs);
      return useDownloadStore.getState().shareDownloads(songs);
    });
  }, []);
}
