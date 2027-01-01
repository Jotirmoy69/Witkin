/** updateStore - the state of the in-app updater. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { downloadUpdate, findUpdate, installApk, openReleasePage, type Update } from '@/lib/appUpdate';
import { busy } from '@/store/busyStore';
import { toast } from '@/store/toastStore';

const DAY = 24 * 60 * 60 * 1000;

interface UpdateState {
  lastCheck: number;
  checking: boolean;
  /** A newer release, while the island offers it. */
  update: Update | null;
  /** Download progress from 0 to 1, or null when not downloading. */
  progress: number | null;
  /** `manual` is the Settings button: it always checks and reports the result. */
  check: (manual?: boolean) => Promise<void>;
  /** Installs the update on Android; opens its download page on an iPhone. */
  install: () => Promise<void>;
  dismiss: () => void;
}

export const useUpdateStore = create<UpdateState>()(
  persist(
    (set, get) => ({
      lastCheck: 0,
      checking: false,
      update: null,
      progress: null,

      check: async (manual = false) => {
        if (get().checking || (!manual && Date.now() - get().lastCheck < DAY)) return;
        set({ checking: true });
        if (manual) busy.set('update-check', 'Checking');
        try {
          const update = await findUpdate();
          set({ lastCheck: Date.now(), update });
          if (manual && !update) toast.info('You have the latest version.');
        } catch (error) {
          console.warn('Update check failed', error);
          if (manual) toast.error('Could not check for updates.');
        } finally {
          set({ checking: false });
          busy.done('update-check');
        }
      },

      install: async () => {
        const { update, progress } = get();
        if (!update || progress !== null) return;
        if (Platform.OS === 'ios') {
          try {
            await openReleasePage(update);
            set({ update: null });
          } catch (error) {
            console.warn('Could not open the release page', error);
            toast.error('The download page could not be opened.');
          }
          return;
        }
        set({ progress: 0 });
        try {
          const apk = await downloadUpdate(update, (value) => set({ progress: value }));
          // The offer stays open: if Android first asks for permission, Update can be pressed again.
          await installApk(apk);
        } catch (error) {
          console.warn('Update failed', error);
          toast.error('The update could not be downloaded or opened.');
        } finally {
          set({ progress: null });
        }
      },

      dismiss: () => set({ update: null }),
    }),
    {
      name: 'witkin-update',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ lastCheck: state.lastCheck }),
    },
  ),
);
