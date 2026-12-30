/** Equalizer settings, saved, and kept applied to the player. Android only. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { levelsFor, type Bands, type PresetId } from '@/lib/equalizerPresets';
import { usePlayerStore } from '@/store/playerStore';

interface NativeEqualizer {
  getBands: () => Bands | null;
  setEqualizer: (enabled: boolean, levels: number[]) => boolean;
}

// Missing on iOS, on web, and in an app built before this feature.
const native = requireOptionalNativeModule<NativeEqualizer>('WitkinEqualizer');

/** Null where there is no equalizer; the UI hides itself. */
export const equalizerBands: Bands | null = native?.getBands() ?? null;

interface EqualizerState {
  enabled: boolean;
  preset: PresetId;
  /** Millibels per band, as last set by hand. */
  custom: number[];
  setEnabled: (enabled: boolean) => void;
  setPreset: (preset: PresetId) => void;
  setBand: (band: number, level: number) => void;
}

export const useEqualizerStore = create<EqualizerState>()(
  persist(
    (set) => ({
      enabled: false,
      preset: 'flat',
      custom: [],
      setEnabled: (enabled) => set({ enabled }),
      setPreset: (preset) => set({ preset }),
      setBand: (band, level) =>
        set((state) => {
          if (!equalizerBands) return state;
          const custom = levelsFor(state.preset, state.custom, equalizerBands);
          custom[band] = level;
          return { preset: 'custom', custom };
        }),
    }),
    { name: 'witkin-equalizer', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

function applyEqualizer() {
  if (!native || !equalizerBands) return;
  const { enabled, preset, custom } = useEqualizerStore.getState();
  native.setEqualizer(enabled, levelsFor(preset, custom, equalizerBands));
}

if (equalizerBands) {
  useEqualizerStore.subscribe(applyEqualizer);
  // The player's audio session may not exist until something plays, so try again then.
  usePlayerStore.subscribe((state, previous) => {
    if (state.isPlaying !== previous.isPlaying || state.currentSong()?.id !== previous.currentSong()?.id) applyEqualizer();
  });
}
