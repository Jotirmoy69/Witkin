/** DesktopDiscovery — the same charts, playlists, artists and genres as on phones, on desktop shelves. */

import { router } from 'expo-router';
import { memo } from 'react';
import { View } from 'react-native';

import { toSong } from '@/api/youtube';
import { Tile } from '@/components/desktop/Tile';
import { TileShelf } from '@/components/desktop/TileShelf';
import { TrackRow } from '@/components/desktop/TrackRow';
import { Button } from '@/components/ui/Button';
import { Moods } from '@/components/ui/HomeDiscovery';
import { SHELVES } from '@/components/ui/HomeMixes';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { rounded, spacing } from '@/design/tokens';
import { useBrowse } from '@/hooks/useBrowse';
import { useTileWidth } from '@/hooks/useTileWidth';
import { getCharts, getMoods, getPlaylist, searchPlaylists, type PlaylistSummary } from '@/sources/youtubeDiscover';

const TRENDING = 5;

export const DesktopDiscovery = memo(function DesktopDiscovery() {
  const charts = useBrowse('discover:charts', getCharts);
  const moods = useBrowse('discover:moods', getMoods);
  const width = useTileWidth();
  const error = charts.error ?? moods.error;
  const today = charts.data?.charts[0];

  return (
    <>
      {today ? <Trending id={today.id} /> : null}
      {SHELVES.map((shelf) => (
        <SearchShelf key={shelf.query} {...shelf} />
      ))}
      {charts.data?.charts.length ? <PlaylistShelf title="Top charts" lists={charts.data.charts} /> : null}
      {charts.data?.artists.length ? (
        <TileShelf title="Top artists">
          {charts.data.artists.map((artist) => (
            <Tile
              key={artist.id}
              round
              id={`artist:${artist.id}`}
              title={artist.name}
              subtitle={artist.subtitle}
              image={artist.image}
              width={width}
              onOpen={() => router.push({ pathname: '/artist/[id]', params: { id: artist.id } })}
            />
          ))}
        </TileShelf>
      ) : null}
      <View style={{ paddingHorizontal: spacing.xs }}>{moods.data?.map((group) => <Moods key={group.title} group={group} />)}</View>
      {error ? (
        <View style={{ alignItems: 'center', gap: spacing.sm, padding: spacing.lg }}>
          <Text variant="bodySm" color="body">
            {error}
          </Text>
          <Button
            label="Try again"
            variant="outline"
            style={{ alignSelf: 'center' }}
            onPress={() => {
              if (charts.error) charts.retry();
              if (moods.error) moods.retry();
            }}
          />
        </View>
      ) : null}
    </>
  );
});

function PlaylistShelf({ title, lists }: { title: string; lists: PlaylistSummary[] }) {
  const width = useTileWidth();
  return (
    <TileShelf title={title}>
      {lists.map((list) => (
        <Tile
          key={list.id}
          id={`mix:${list.id}`}
          title={list.title}
          subtitle={list.subtitle}
          image={list.artwork}
          width={width}
          songs={async () => (await getPlaylist(list.id)).tracks.map(toSong)}
          onOpen={() => router.push({ pathname: '/mix/[id]', params: { id: list.id } })}
        />
      ))}
    </TileShelf>
  );
}

/** Keeps its place while loading; left out if it cannot load or has nothing. */
function SearchShelf({ title, query }: { title: string; query: string }) {
  const { data, error } = useBrowse(`shelf:${query}`, (signal) => searchPlaylists(query, signal));
  const width = useTileWidth();
  if (error || data?.length === 0) return null;
  if (data) return <PlaylistShelf title={title} lists={data.slice(0, 12)} />;
  const cover = width - spacing.sm * 2;
  return (
    <TileShelf title={title}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={{ width, padding: spacing.sm, gap: spacing.xs }}>
          <Skeleton width={cover} height={cover} radius={rounded.sm + 2} />
          <Skeleton width="70%" height={14} />
        </View>
      ))}
    </TileShelf>
  );
}

/** The first songs of today's chart. */
function Trending({ id }: { id: string }) {
  // The same key as the chart's page, so "Show all" opens at once.
  const { data } = useBrowse(`mix:${id}`, (signal) => getPlaylist(id, signal));
  const songs = data?.tracks.map(toSong) ?? [];
  if (songs.length === 0) return null;
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <TileShelf title="Trending songs" onSeeAll={() => router.push({ pathname: '/mix/[id]', params: { id } })}>
        {null}
      </TileShelf>
      <View style={{ paddingHorizontal: spacing.base, marginTop: -spacing.lg, marginBottom: spacing.base }}>
        {songs.slice(0, TRENDING).map((song, i) => (
          <TrackRow key={song.id} song={song} context={songs} number={i + 1} />
        ))}
      </View>
    </View>
  );
}
