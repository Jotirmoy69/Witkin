/** shellStore — how the desktop app's panels were left, and what its search box says. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SHELL } from '@/desktop/shell';

export type PanelTab = 'song' | 'queue' | 'recent' | 'lyrics';

interface ShellState {
  library: number;
  collapsed: boolean;
  panel: PanelTab | null;
  panelSize: number;
  /** The words across the whole window. */
  bigLyrics: boolean;
  /** What the volume returns to when the sound comes back on. */
  loud: number;
  /** The list that is playing, and the queue it started. */
  from: { key: string; epoch: number } | null;
  setCollapsed: (collapsed: boolean) => void;
  /** Opens a tab of the side panel, or closes the panel if that tab is showing. */
  togglePanel: (tab: PanelTab) => void;
}

export const useShellStore = create<ShellState>()(
  persist(
    (set) => ({
      library: SHELL.library.start,
      collapsed: false,
      panel: 'song',
      panelSize: SHELL.panel.start,
      bigLyrics: false,
      loud: 100,
      from: null,
      setCollapsed: (collapsed) => set({ collapsed }),
      togglePanel: (tab) => set((s) => ({ panel: s.panel === tab ? null : tab })),
    }),
    {
      name: 'witkin-desktop-shell',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ library, collapsed, panel, panelSize, loud }) => ({ library, collapsed, panel, panelSize, loud }),
    },
  ),
);
