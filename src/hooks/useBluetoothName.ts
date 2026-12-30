/** The name of the Bluetooth device music is playing through, or null. Android only. */

import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { usePlayerStore } from '@/store/playerStore';

interface AudioOutput {
  getBluetoothName: () => string | null;
  addListener: (event: 'onChange', listener: () => void) => { remove: () => void };
}

// Missing on iOS, on web, and in an app built before this feature.
const audioOutput = requireOptionalNativeModule<AudioOutput>('AudioOutput');

export function useBluetoothName() {
  const [name, setName] = useState<string | null>(null);
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  useEffect(() => {
    if (!audioOutput) return;
    let later: ReturnType<typeof setTimeout>;
    const read = () => setName(audioOutput.getBluetoothName());
    // Android can report a new device a moment before audio moves to it.
    const refresh = () => {
      read();
      clearTimeout(later);
      later = setTimeout(read, 1500);
    };
    refresh();
    const devices = audioOutput.addListener('onChange', refresh);
    const app = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearTimeout(later);
      devices.remove();
      app.remove();
    };
    // Re-read on play and pause too: the output can be switched from the system panel.
  }, [isPlaying]);

  return name;
}
