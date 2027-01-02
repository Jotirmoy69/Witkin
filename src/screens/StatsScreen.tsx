/** StatsScreen — how long you have listened, the last week, and what you play most. */

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { RollingText } from '@/components/ui/RollingText';
import { SongRow } from '@/components/ui/SongRow';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing, themed } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { formatListened, lastDays, top, type SongStat } from '@/lib/listeningStats';
import { useListeningStore } from '@/store/listeningStore';
import type { Song } from '@/types';

const CHART_HEIGHT = 120;

const cardStyles = themed(() => ({
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: rounded.lg,
    borderWidth: 0.5,
    borderColor: colors.hairlineStrong,
    padding: spacing.base,
    ...shadows.card,
  },
}));

const toSong = ({ seconds, plays, ...info }: SongStat): Song => ({ ...info, duration: '' });

const playsLabel = (plays: number) => `${plays} ${plays === 1 ? 'play' : 'plays'}`;

export function StatsScreen() {
  const totalSeconds = useListeningStore((s) => s.totalSeconds);
  const days = useListeningStore((s) => s.days);
  const songStats = useListeningStore((s) => s.songs);
  const artistStats = useListeningStore((s) => s.artists);
  const since = useListeningStore((s) => s.since);
  const [by, setBy] = useState<'seconds' | 'plays'>('seconds');
  const { play } = useSongActions();

  const week = lastDays(days, 7);
  const today = week[week.length - 1].seconds;
  const weekTotal = week.reduce((sum, day) => sum + day.seconds, 0);
  const most = Math.max(...week.map((day) => day.seconds), 1);
  const topSongs = top(songStats, by);
  const topArtists = top(artistStats, by);
  const context = topSongs.map(toSong);

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
          <ChevronLeft size={26} color={colors.ink} />
        </IconButton>
        <Text variant="displayMd" style={{ marginTop: spacing.base, marginBottom: spacing.base }}>
          Listening stats
        </Text>

        <Squircle style={cardStyles.card}>
          <Text variant="captionUpper" color="muted">
            Total listening time
          </Text>
          <RollingText variant="displayLg" rising>
            {formatListened(totalSeconds)}
          </RollingText>
        </Squircle>

        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
          <Tile label="Today" seconds={today} />
          <Tile label="Last 7 days" seconds={weekTotal} />
        </View>

        <Squircle style={[cardStyles.card, { marginTop: spacing.sm }]}>
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            {week.map((day, i) => (
              <View
                key={day.key}
                accessible
                accessibilityLabel={`${day.date.toDateString()}: ${formatListened(day.seconds)}`}
                style={{ flex: 1, alignItems: 'center', gap: spacing.xxs }}>
                <Text variant="captionUpper" color="muted" numberOfLines={1} adjustsFontSizeToFit style={{ letterSpacing: 0, textTransform: 'none' }}>
                  {day.seconds >= 60 ? formatListened(day.seconds) : ' '}
                </Text>
                <View style={{ height: CHART_HEIGHT, alignSelf: 'stretch', justifyContent: 'flex-end', alignItems: 'center' }}>
                  <View
                    style={{
                      width: '64%',
                      height: Math.max(3, (day.seconds / most) * CHART_HEIGHT),
                      borderRadius: rounded.xs,
                      backgroundColor: i === week.length - 1 ? colors.accent : colors.hairlineStrong,
                    }}
                  />
                </View>
                <Text variant="caption" color={i === week.length - 1 ? 'ink' : 'muted'}>
                  {day.date.toLocaleDateString(undefined, { weekday: 'narrow' })}
                </Text>
              </View>
            ))}
          </View>
        </Squircle>

        {topSongs.length > 0 ? (
          <>
            <View style={{ marginTop: spacing.lg }}>
              <SegmentedControl
                options={[{ id: 'seconds', label: 'By time' }, { id: 'plays', label: 'By plays' }]}
                value={by}
                onChange={setBy}
              />
            </View>
            {since ? (
              <Text variant="caption" color="muted" style={{ marginTop: spacing.xs }}>
                Songs and artists are counted from {new Date(`${since}T12:00:00`).toLocaleDateString()}.
              </Text>
            ) : null}
            <Text variant="displaySm" style={{ marginTop: spacing.base, marginBottom: spacing.sm }}>
              Top songs
            </Text>
          </>
        ) : null}
      </View>

      {topSongs.length === 0 ? (
        <EmptyState title="No top songs yet" message="Play some music and your most-heard songs and artists will show up here." />
      ) : (
        topSongs.map((stat, i) => (
          <SongRow
            key={stat.id}
            song={context[i]}
            context={context}
            onPress={() => play(context[i], context)}
            trailing={
              <Text variant="caption" color="onDarkSoft" style={{ marginLeft: spacing.xs }}>
                {by === 'seconds' ? formatListened(stat.seconds) : playsLabel(stat.plays)}
              </Text>
            }
          />
        ))
      )}

      {topArtists.length > 0 ? (
        <View style={{ paddingHorizontal: spacing.base }}>
          <Text variant="displaySm" style={{ marginTop: spacing.lg, marginBottom: spacing.sm }}>
            Top artists
          </Text>
          <Squircle style={[cardStyles.card, { paddingVertical: spacing.xs }]}>
            {topArtists.map((artist, i) => (
              <View key={artist.name} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}>
                <Text variant="caption" color="muted" style={{ width: 20 }}>
                  {i + 1}
                </Text>
                <Text variant="titleSm" numberOfLines={1} style={{ flex: 1 }}>
                  {artist.name}
                </Text>
                <Text variant="caption" color="body">
                  {formatListened(artist.seconds)} · {playsLabel(artist.plays)}
                </Text>
              </View>
            ))}
          </Squircle>
        </View>
      ) : null}
    </Screen>
  );
}

function Tile({ label, seconds }: { label: string; seconds: number }) {
  return (
    <Squircle style={[cardStyles.card, { flex: 1 }]}>
      <Text variant="captionUpper" color="muted">
        {label}
      </Text>
      <RollingText variant="displaySm" rising>
        {formatListened(seconds)}
      </RollingText>
    </Squircle>
  );
}

export default StatsScreen;
