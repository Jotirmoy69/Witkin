/**
 * BusyWatch - tells the island about the waits that belong to no one screen: a
 * Jam, a song on its way, and signing in or out.
 */

import { useAccountStore } from '@/store/accountStore';
import { useBusy } from '@/store/busyStore';
import { useJamStore } from '@/store/jamStore';
import { usePlayerStore } from '@/store/playerStore';

export function BusyWatch() {
  const joining = useJamStore((s) => s.joining);
  const offline = useJamStore((s) => s.offline);
  const fetching = useJamStore((s) => s.fetching);
  const inJam = useJamStore((s) => s.code !== null);
  const isHost = useJamStore((s) => s.isHost);
  const alone = useJamStore((s) => s.members.length <= 1);
  const song = usePlayerStore((s) => s.currentSong() !== null);
  // Getting the last song ready on opening is nothing anyone waits for.
  const loading = usePlayerStore((s) => s.pendingPlay || (s.isPlaying && s.isBuffering));
  const signing = useAccountStore((s) => s.busy);
  const signedIn = useAccountStore((s) => s.email !== null);

  const jam = joining
    ? offline
      ? 'Searching'
      : 'Joining'
    : fetching
      ? 'Getting song'
      : inJam && (isHost ? alone : !song)
        ? 'Waiting'
        : null;

  useBusy('jam', jam);
  useBusy('song', loading ? 'Loading' : null);
  useBusy('account', signing ? (signedIn ? 'Signing out' : 'Signing in') : null);
  return null;
}
