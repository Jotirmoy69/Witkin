/**
 * PlayerHost - starts the audio engine and the listening tracker. Playback itself
 * lives in `@/player/engine`, outside React, so it carries on with no screen open.
 */

import { useEffect } from 'react';

import { startPlayerEngine } from '@/player/engine';
import { startListeningTracker } from '@/player/listeningTracker';

export function PlayerHost() {
  useEffect(() => startPlayerEngine(), []);

  // After the engine, which sets the native player up.
  useEffect(() => startListeningTracker(), []);

  return null;
}
