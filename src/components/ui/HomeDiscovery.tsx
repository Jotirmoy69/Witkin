/**
 * HomeDiscovery — trending songs, top charts, top artists and moods & genres,
 * below Home's own content. It loads after Home is on screen and only ever
 * shows what arrived: placeholders first, one retry note if something failed.
 */

import { router } from 'expo-router';
import { memo } from 'react';
import { FlatList, ScrollView, View } from 'react-native';

import { toSong } from '@/api/youtube';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { HomeMixes } from '@/components/ui/HomeMixes';
import { MediaCard } from '@/components/ui/MediaCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Shelf } from '@/components/ui/Shelf';
import { SkeletonRow } from '@/components/ui/Skeleton';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/design/tokens';
import { useBrowse } from '@/hooks/useBrowse';
import { getCharts, getMoods, getPlaylist, type MoodGroup } from '@/sources/youtubeDiscover';

export const HomeDiscovery = memo(function HomeDiscovery() {
  const charts = useBrowse('discover:charts', getCharts);
  const moods = useBrowse('discover:moods', getMoods);
  const today = charts.data?.charts[0];
  const error = charts.error ?? moods.error;

  return (
    <View style={{ marginTop: spacing.xl }}>
      <HomeMixes />
      {today ? <Trending id={today.id} /> : null}
      {!charts.data && !charts.error ? <Loading /> : null}

      {charts.data && charts.data.charts.length > 0 ? (
        <Shelf title="Top charts">
          {charts.data.charts.map((chart) => (
            <MediaCard
              key={chart.id}
              title={chart.title}
              subtitle={chart.subtitle}
              image={chart.artwork}
              onPress={() => router.push({ pathname: '/mix/[id]', params: { id: chart.id } })}
            />
          ))}
        </Shelf>
      ) : null}

      {charts.data && charts.data.artists.length > 0 ? (
        <View style={{ marginBottom: spacing.xl }}>
          <View style={{ paddingHorizontal: spacing.base }}>
            <SectionHeader title="Top artists" />
          </View>
          <FlatList
            horizontal
            data={charts.data.artists}
            keyExtractor={(a) => a.id}
            initialNumToRender={4}
            windowSize={5}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.base, gap: spacing.base }}
            renderItem={({ item }) => (
              <MediaCard
                round
                size={112}
                title={item.name}
                subtitle={item.subtitle}
                image={item.image}
                onPress={() => router.push({ pathname: '/artist/[id]', params: { id: item.id } })}
              />
            )}
          />
        </View>
      ) : null}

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
});

function Loading() {
  return (
    <View accessibilityLabel="Loading" style={{ marginBottom: spacing.xl }}>
      {[0, 1, 2].map((i) => (
        <SkeletonRow key={i} />
      ))}
    </View>
  );
}

/** The first songs of today's chart; the rest are a tap away. */
function Trending({ id }: { id: string }) {
  // The same key as the playlist page, so "See all" opens at once.
  const { data, error, retry } = useBrowse(`mix:${id}`, (signal) => getPlaylist(id, signal));
  const songs = data?.tracks.map(toSong) ?? [];
  if (data && songs.length === 0) return null;

  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <SectionHeader
          title="Trending songs"
          actionLabel="See all"
          onAction={() => router.push({ pathname: '/mix/[id]', params: { id } })}
        />
      </View>
      {data ? (
        songs.slice(0, 5).map((song) => <SongRow key={song.id} song={song} context={songs} />)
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.base, gap: spacing.xs }}>
        {columns.map((column) => (
          <View key={column[0].params} style={{ gap: spacing.xs }}>
            {column.map((mood) => (
              <Chip
                key={mood.params}
                label={mood.title}
                style={{ justifyContent: 'center' }}
                onPress={() => router.push({ pathname: '/mood', params: { params: mood.params, title: mood.title } })}
              />
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
