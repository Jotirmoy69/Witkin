/** NowPanel — the right side: the song that is playing, what comes next, what played before, or its words. */

import { X } from 'lucide-react-native';
import { FlatList, ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { BarButton } from '@/components/desktop/BarButton';
import { SongCover } from '@/components/desktop/SongCover';
import { TextLink } from '@/components/desktop/TextLink';
import { TrackRow } from '@/components/desktop/TrackRow';
import { Lyrics } from '@/components/player/LyricsSheet';
import { LikeButton } from '@/components/ui/LikeButton';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SortableList } from '@/components/ui/SortableList';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { useBrowseLinks } from '@/hooks/useBrowseLinks';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore, type PanelTab } from '@/store/shellStore';
import type { Song } from '@/types';

const TABS = [
  { id: 'song', label: 'Playing' },
  { id: 'queue', label: 'Queue' },
  { id: 'recent', label: 'Recent' },
  { id: 'lyrics', label: 'Lyrics' },
] as const;

export function NowPanel({ tab, width }: { tab: PanelTab; width: number }) {
  const song = usePlayerStore((s) => s.currentSong());

  return (
    <View accessibilityLabel="Now playing" style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <SegmentedControl options={TABS} value={tab} onChange={(panel) => useShellStore.setState({ panel })} />
        </View>
        <BarButton label="Close panel" tip="below" tipEnd onPress={() => useShellStore.setState({ panel: null })}>
          <X size={18} color={colors.body} />
        </BarButton>
      </View>
      <Animated.View key={tab} entering={FadeIn.duration(180)} style={{ flex: 1 }}>
        {tab === 'recent' ? (
          <Recent />
        ) : !song ? (
          <Text variant="bodySm" color="muted" style={{ padding: spacing.base, textAlign: 'center' }}>
            Nothing is playing yet.
          </Text>
        ) : tab === 'song' ? (
          <Playing song={song} size={width - spacing.base * 2} />
        ) : tab === 'queue' ? (
          <Queue />
        ) : (
          // The words are light on dark, as they are on phones.
          <View style={{ flex: 1, margin: spacing.sm, marginTop: 0, paddingTop: spacing.base, borderRadius: rounded.md, overflow: 'hidden', backgroundColor: colors.canvasDeep }}>
            <Lyrics song={song} fill />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

function Playing({ song, size }: { song: Song; size: number }) {
  const { openArtist } = useBrowseLinks();
  const coming = usePlayerStore((s) => s.queue[s.currentIndex + 1] ?? s.autoplayQueue[0]);
  const queue = usePlayerStore((s) => s.queue);

  return (
    <ScrollFade color={colors.canvas}>
      {(fade) => (
        <ScrollView {...fade} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: spacing.base, paddingTop: spacing.xxs, gap: spacing.base }}>
          <SongCover id={song.id} uri={song.thumbnail} size={size} radius={rounded.md} lifted />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <Animated.View key={song.id} entering={FadeIn.duration(260)} style={{ flex: 1, minWidth: 0 }}>
              <Text variant="displaySm" numberOfLines={2}>
                {song.title}
              </Text>
              <TextLink label={`Go to ${song.artist}`} variant="bodyMd" onPress={() => openArtist(song)}>
                {song.artist}
              </TextLink>
            </Animated.View>
            <LikeButton song={song} size={22} />
          </View>
          {coming ? (
            <View style={{ borderRadius: rounded.md, backgroundColor: colors.surfaceCard, padding: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.xs }}>
                <Text variant="titleSm">Next up</Text>
                <TextLink label="Open queue" variant="caption" onPress={() => useShellStore.setState({ panel: 'queue' })}>
                  Open queue
                </TextLink>
              </View>
              <TrackRow song={coming} context={queue.some((s) => s.id === coming.id) ? queue : undefined} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </ScrollFade>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text variant="titleSm" style={{ paddingHorizontal: spacing.xs, paddingTop: spacing.sm, paddingBottom: spacing.xxs }}>
      {children}
    </Text>
  );
}

function Recent() {
  const songs = usePlayerStore((s) => s.recentlyPlayed);

  return (
    <ScrollFade color={colors.canvas}>
      {(fade) => (
        <FlatList
          {...fade}
          style={{ marginHorizontal: spacing.xs }}
          contentContainerStyle={{ paddingBottom: spacing.base }}
          data={songs}
          keyExtractor={(song) => song.id}
          ListHeaderComponent={songs.length ? <Heading>Recently played</Heading> : null}
          renderItem={({ item }) => <TrackRow song={item} context={songs} />}
          ListEmptyComponent={
            <Text variant="bodySm" color="muted" style={{ padding: spacing.base, textAlign: 'center' }}>
              Songs you play will show up here.
            </Text>
          }
        />
      )}
    </ScrollFade>
  );
}

function Queue() {
  const queue = usePlayerStore((s) => s.queue);
  const autoplay = usePlayerStore((s) => s.autoplayQueue);
  const index = usePlayerStore((s) => s.currentIndex);
  const { removeFromQueue, removeFromAutoplayQueue, moveUpcoming } = usePlayerStore.getState();
  const next = queue.slice(index + 1);

  return (
    <SortableList
      songs={next}
      fade={colors.canvas}
      style={{ marginHorizontal: spacing.xs }}
      paddingBottom={spacing.base}
      liftedStyle={{ borderRadius: rounded.sm + 2, backgroundColor: colors.surfaceCard, ...shadows.float }}
      onMove={(song, to) => moveUpcoming(song.id, to)}
      header={
        <>
          {queue[index] ? <Heading>Now playing</Heading> : null}
          {queue[index] ? <TrackRow song={queue[index]} context={queue} /> : null}
          {next.length ? <Heading>Next up</Heading> : null}
        </>
      }
      renderSong={(song) => <TrackRow song={song} context={queue} onRemove={() => removeFromQueue(song.id)} />}
      footer={
        <>
          {autoplay.length ? <Heading>Similar songs</Heading> : null}
          {autoplay.map((song) => (
            <TrackRow key={song.id} song={song} context={autoplay} onRemove={() => removeFromAutoplayQueue(song.id)} />
          ))}
        </>
      }
    />
  );
}
