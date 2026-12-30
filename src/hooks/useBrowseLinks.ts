/** "Go to artist" and "Go to album", from anywhere a song is shown. */

import { router, useNavigationContainerRef, type Href } from 'expo-router';
import { useCallback } from 'react';

import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

export function useBrowseLinks() {
  const navigation = useNavigationContainerRef();

  const open = useCallback(
    (href: Href) => {
      // A page opened from the player or queue takes its place, or it would open behind.
      const route = (navigation.getCurrentRoute() as { name?: string } | undefined)?.name;
      if (route === 'now-playing' || route === 'queue') router.replace(href);
      else router.push(href);
    },
    [navigation],
  );

  /** The screen looks the ID up, so this opens at once. */
  const find = useCallback(
    (pathname: '/artist/[id]' | '/album/[id]', song: Song) => {
      if (song.source === 'local') return toast.info('Not available for files on this phone.');
      open({
        pathname,
        params: {
          id: 'find',
          videoId: song.source === 'jiosaavn' ? '' : song.id,
          title: song.title,
          artist: song.artist,
        },
      });
    },
    [open],
  );

  const openArtist = useCallback((song: Song) => find('/artist/[id]', song), [find]);
  const openAlbum = useCallback((song: Song) => find('/album/[id]', song), [find]);

  return { openArtist, openAlbum };
}
