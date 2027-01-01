/**
 * HomeMixes - ready-made things to play on Home, so nobody has to build a
 * playlist first: a mix for each artist heard lately, then YouTube Music's own
 * playlists for the usual moods and languages.
 */

import { router } from 'expo-router';
import { memo } from 'react';
import { View } from 'react-native';

import { coverFor, MediaCard, MediaCardPlaceholder } from '@/components/ui/MediaCard';
import { Shelf } from '@/components/ui/Shelf';
import { useLazyBrowse } from '@/hooks/useLazyBrowse';
import { useSongActions } from '@/hooks/useSongActions';
import { searchPlaylists } from '@/sources/youtubeDiscover';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

export const SHELVES = [
  { title: 'Punjabi bangers', query: 'punjabi hits' },
  { title: 'Love songs', query: 'love songs hindi' },
  { title: 'Bangla', query: 'bangla hits' },
  { title: 'Hindi hits', query: 'hindi hits' },
  { title: 'Pop hits', query: 'pop hits' },
  { title: 'Party', query: 'party hits' },
  { title: 'Sad songs', query: 'sad songs' },
  { title: 'Chill', query: 'lofi chill' },
];

const MAX_MIXES = 8;
const CARD = 128;

export const HomeMixes = memo(function HomeMixes() {
  return (
    <>
      <MadeForYou />
      {SHELVES.map((shelf) => (
        <Playlists key={shelf.query} {...shelf} />
      ))}
    </>
  );
});

/** Each artist heard lately, with the newest song of theirs. */
export function artistMixes(recents: Song[]): Map<string, Song> {
  const mixes = new Map<string, Song>();
  for (const song of recents) {
    const artist = song.artist.split(/,| & | feat\.? | ft\.? /i)[0].trim();
    if (song.source !== 'local' && artist && !mixes.has(artist) && mixes.size < MAX_MIXES) mixes.set(artist, song);
  }
  return mixes;
}

/** One song per artist heard lately; songs like it follow when it ends. */
function MadeForYou() {
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const { play } = useSongActions();

  const mixes = artistMixes(recents);
  if (mixes.size === 0) return null;

  return (
    <Shelf title="Made for you" itemWidth={CARD}>
      {[...mixes].map(([artist, song]) => (
        <MediaCard
          key={artist}
          title={`${artist} Mix`}
          subtitle={`Starts with ${song.title}`}
          image={song.thumbnail}
          onPress={() => play(song)}
        />
      ))}
    </Shelf>
  );
}

/** A shelf that has nothing to show, or cannot load, is left out. */
function Playlists({ title, query }: { title: string; query: string }) {
  const { data, waiting, onLayout } = useLazyBrowse(`shelf:${query}`, (signal) => searchPlaylists(query, signal));

  return (
    <View onLayout={onLayout}>
      {waiting || data?.length ? (
        <Shelf title={title} itemWidth={CARD} placeholder={<MediaCardPlaceholder />}>
          {data?.slice(0, 10).map((list) => (
            <MediaCard
              key={list.id}
              title={list.title}
              image={coverFor(list.artwork, CARD)}
              onPress={() => router.push({ pathname: '/mix/[id]', params: { id: list.id } })}
            />
          ))}
        </Shelf>
      ) : null}
    </View>
  );
}
