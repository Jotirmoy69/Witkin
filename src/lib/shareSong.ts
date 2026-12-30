/** Opens the system share sheet for a song. Sends a link only, never the audio file. */

import { Share } from 'react-native';

import { shareText } from '@/sources/shareLink';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

/** One share at a time, so a double tap cannot open two sheets. */
let pending: Promise<void> | null = null;

/** A file on the phone has no page to link to. */
type Linked = Song & { source?: Exclude<Song['source'], 'local'> };

async function open(song: Linked) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8_000);
  let message: string;
  try {
    message = await shareText(song, abort.signal);
  } catch {
    toast.error('Could not get the song link. Check your connection.');
    return;
  } finally {
    clearTimeout(timer);
  }
  try {
    await Share.share({ message, title: song.title }, { dialogTitle: 'Share song', subject: song.title });
  } catch {
    toast.error('Sharing is not available here.');
  }
}

export function shareSong(song: Song): Promise<void> {
  const { source } = song;
  if (source === 'local') {
    toast.info('Files on this phone have no link to share.');
    return Promise.resolve();
  }
  pending ??= open({ ...song, source }).finally(() => {
    pending = null;
  });
  return pending;
}
