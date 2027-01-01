/**
 * outputStore — where the music comes out. While `elsewhere` is set, another of
 * the listener's devices is playing: the player store shows that device's song,
 * and the engine here stays silent.
 */

import { create } from 'zustand';

export interface Device {
  id: string;
  name: string;
  kind: 'phone' | 'computer';
}

interface OutputState {
  elsewhere: Device | null;
  /** The other device's volume; ours stays in the player store. */
  volume: number;
}

export const useOutputStore = create<OutputState>(() => ({ elsewhere: null, volume: 100 }));

export const playsElsewhere = () => useOutputStore.getState().elsewhere !== null;
