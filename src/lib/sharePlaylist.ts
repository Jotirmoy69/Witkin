/**
 * Sharing a playlist with a friend. A copy of it is saved under a code, and the
 * friend gets a link that opens that copy in Witkins. Sharing again updates the
 * copy under the same code.
 */

import { Share } from 'react-native';

import { supabase } from '@/lib/supabase';
import { useLibraryStore } from '@/store/libraryStore';
import type { Playlist, Song } from '@/types';

/** A web page that opens the app, since chats don't make `witkin://` links tappable. */
const PAGE = 'https://jotirmoy69.github.io/Witkin/';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 10;

export interface SharedPlaylist {
  name: string;
  cover?: string;
  songs: Song[];
}

/** The code in a pasted link or message, if there is one. */
export function findShareCode(text: string): string | null {
  const linked = /(?:[?&]c=|shared\/)([A-Z0-9]{10})(?![A-Z0-9])/i.exec(text);
  const bare = new RegExp(`(?<![A-Z0-9])[${LETTERS}]{${CODE_LENGTH}}(?![A-Z0-9])`).exec(text);
  return (linked?.[1] ?? bare?.[0])?.toUpperCase() ?? null;
}

/** Only songs another phone can play, without anything private to this one. */
function shareable(songs: Song[]): Song[] {
  return songs.filter((s) => s.source !== 'local').map(({ localUri: _file, suggested: _pick, ...song }) => song);
}

export async function sharePlaylist(playlist: Playlist): Promise<void> {
  const songs = shareable(playlist.songs);
  if (songs.length === 0) throw new Error('Add some songs before sharing.');

  const code =
    playlist.shareCode ?? Array.from({ length: CODE_LENGTH }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const { error } = await supabase
    .from('shared_playlists')
    .upsert({ code, name: playlist.name, cover: playlist.cover ?? null, songs, updated_at: new Date().toISOString() });
  if (error) throw new Error('Could not share this playlist. Check your connection.');
  useLibraryStore.getState().setShareCode(playlist.id, code);

  // Leave the link out until the page is actually there.
  const online = await fetch(PAGE, { method: 'HEAD' }).then((r) => r.ok, () => false);
  await Share.share({
    message: [
      `Listen to my playlist "${playlist.name}" on Witkins.`,
      online ? `${PAGE}?c=${code}` : null,
      `In Witkins, open Library, tap the link icon and paste this code: ${code}`,
    ]
      .filter(Boolean)
      .join('\n'),
  });
}

/** Someone else wrote this, so take only what is well formed. */
export async function fetchSharedPlaylist(code: string): Promise<SharedPlaylist | null> {
  const { data, error } = await supabase.rpc('get_shared_playlist', { share_code: code });
  if (error) throw error;
  const row = (data as { name?: unknown; cover?: unknown; songs?: unknown }[] | null)?.[0];
  if (!row || !Array.isArray(row.songs)) return null;
  const songs = (row.songs as Song[]).filter(
    (s) => s && typeof s.id === 'string' && typeof s.title === 'string' && typeof s.artist === 'string' && s.source !== 'local',
  );
  return {
    name: String(row.name ?? 'Shared playlist'),
    cover: typeof row.cover === 'string' && row.cover.startsWith('data:image/') ? row.cover : undefined,
    songs: shareable(songs),
  };
}
