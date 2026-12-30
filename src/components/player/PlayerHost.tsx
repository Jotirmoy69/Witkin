/**
 * PlayerHost - starts the audio engine and counts listening time. Playback itself
 * lives in `@/player/engine`, outside React, so it carries on with no screen open.
 */

import { useEffect } from 'react';

import { startPlayerEngine } from '@/player/engine';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';

export function PlayerHost() {
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  useEffect(() => startPlayerEngine(), []);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => useListeningStore.getState().addSeconds(1), 1000);
    return () => clearInterval(interval);
  }, [isPlaying]);

  return null;
}
