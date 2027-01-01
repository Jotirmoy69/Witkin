/**
 * HomeDiscovery — trending songs, top charts, top artists and moods & genres,
 * below Home's own content. Each part loads when its turn comes (see
 * `useLazyBrowse`) and only ever shows what arrived: placeholders first, one
 * retry note if something failed.
 */

import { router } from 'expo-router';
import { memo } from 'react';
import { FlatList, View } from 'react-native';

import { toSong } from '@/api/youtube';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { HomeMixes } from '@/components/ui/HomeMixes';
import { coverFor, MediaCard, MediaCardPlaceholder } from '@/components/ui/MediaCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Shelf } from '@/components/ui/Shelf';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { PageLoaderContext, useLazyBrowse, type PageLoader } from '@/hooks/useLazyBrowse';
import { getCharts, getMoods, getPlaylist, type MoodGroup } from '@/sources/youtubeDiscover';

const CARD = 128;
const ARTIST = 112;
const TRENDING = 5;

/** `loader` is told about scrolling by the page this is on. */
export const HomeDiscovery = memo(function HomeDiscovery({ loader }: { loader: PageLoader }) {
  return (
    <PageLoaderContext value={loader}>
      <Sections loader={loader} />
    </PageLoaderContext>
  );
});

function Sections({ loader }: { loader: PageLoader }) {
  const charts = useLazyBrowse('discover:charts', getCharts);
  const moods = useLazyBrowse('discover:moods', getMoods);
  const today = charts.data?.charts[0];
  const error = charts.error ?? moods.error;

  return (
    <View onLayout={loader.placePage} style={{ marginTop: spacing.xl }}>
      <HomeMixes />

      <View onLayout={charts.onLayout} />
      {today ? <Trending id={today.id} /> : charts.waiting ? <TrendingWaiting /> : null}

      {charts.waiting || charts.data?.charts.length ? (
        <Shelf title="Top charts" itemWidth={CARD} placeholder={<MediaCardPlaceholder subtitle />}>
          {charts.data?.charts.map((chart) => (
            <MediaCard
              key={chart.id}
              title={chart.title}
              subtitle={chart.subtitle}
              image={coverFor(chart.artwork, CARD)}
              onPress={() => router.push({ pathname: '/mix/[id]', params: { id: chart.id } })}
            />
          ))}
        </Shelf>
      ) : null}

      {charts.waiting || charts.data?.artists.length ? (
        <Shelf title="Top artists" itemWidth={ARTIST} placeholder={<MediaCardPlaceholder round size={ARTIST} subtitle />}>
          {charts.data?.artists.map((artist) => (
            <MediaCard
              key={artist.id}
              round
              size={ARTIST}
              title={artist.name}
              subtitle={artist.subtitle}
              image={coverFor(artist.image, ARTIST)}
              onPress={() => router.push({ pathname: '/artist/[id]', params: { id: artist.id } })}
            />
          ))}
        </Shelf>
      ) : null}

      <View onLayout={moods.onLayout} />
      {moods.data?.map((group) => <Moods key={group.title} group={group} />)}

      {error ? (
        <View style={{ alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.base, marginBottom: spacing.xl }}>
          <Text variant="bodySm" color="body" style={{ textAlign: 'center' }}>
            {error}
          </Text>
          <Button
            label="Try again"
            variant="outline"
            onPress={() => {
              if (charts.error) charts.retry();
              if (moods.error) moods.retry();
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

function TrendingWaiting() {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <SectionHeader title="Trending songs" />
      </View>
      <Loading />
    </View>
  );
}

/** As tall as the songs that replace it, and still: an animation here would run for as long as it is out of sight. */
function Loading() {
  return (
    <View accessibilityLabel="Loading">
      {Array.from({ length: TRENDING }, (_, i) => (
        <View
          key={i}
          style={{
            marginHorizontal: spacing.base,
            marginBottom: spacing.xs,
            padding: spacing.xs,
            borderRadius: rounded.mini,
            backgroundColor: colors.canvasDeep,
          }}>
          <View style={{ padding: spacing.xs }}>
            <Text variant="titleSm"> </Text>
            <Text variant="caption"> </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** The first songs of today's chart; the rest are a tap away. */
function Trending({ id }: { id: string }) {
  // The same key as the playlist page, so "See all" opens at once.
  const { data, error, retry, onLayout } = useLazyBrowse(`mix:${id}`, (signal) => getPlaylist(id, signal));
  const songs = data?.tracks.map(toSong) ?? [];
  if (data && songs.length === 0) return null;

  return (
    <View onLayout={onLayout} style={{ marginBottom: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <SectionHeader
          title="Trending songs"
          actionLabel="See all"
          onAction={() => router.push({ pathname: '/mix/[id]', params: { id } })}
        />
      </View>
      {data ? (
        songs.slice(0, TRENDING).map((song) => <SongRow key={song.id} song={song} context={songs} />)
      ) : error ? (
        <View style={{ alignItems: 'center', gap: spacing.sm }}>
          <Text variant="bodySm" color="body">
            {error}
          </Text>
          <Button label="Try again" variant="outline" onPress={retry} />
        </View>
      ) : (
        <Loading />
      )}
    </View>
  );
}

const ColumnGap = () => <View style={{ width: spacing.xs }} />;

/** Chips in columns that scroll sideways, so dozens of genres stay short. */
export function Moods({ group }: { group: MoodGroup }) {
  const perColumn = 3;
  const columns = Array.from({ length: Math.ceil(group.moods.length / perColumn) }, (_, i) =>
    group.moods.slice(i * perColumn, (i + 1) * perColumn),
  );

  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <SectionHeader title={group.title} />
      </View>
      <FlatList
        horizontal
        data={columns}
        keyExtractor={(column) => column[0].params}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.base }}
        ItemSeparatorComponent={ColumnGap}
        renderItem={({ item: column }) => (
          <View style={{ gap: spacing.xs }}>
            {column.map((mood) => (
              <Chip
                key={mood.params}
                label={mood.title}
                style={{ justifyContent: 'center' }}
                onPress={() => router.push({ pathname: '/mood', params: { params: mood.params, title: mood.title } })}
              />
            ))}
          </View>
        )}
      />
    </View>
  );
}
