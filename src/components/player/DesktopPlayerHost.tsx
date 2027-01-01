/** PlayerHost for the Windows app: the same engine as on phones, not YouTube's player. */

import { useEffect } from 'react';

import { startPlayerEngine } from '@/player/engine';
import { startListeningTracker } from '@/player/listeningTracker';

export function DesktopPlayerHost() {
  useEffect(() => startPlayerEngine(), []);
  // After the engine, which sets the player up.
  useEffect(() => startListeningTracker(), []);
  return null;
}
