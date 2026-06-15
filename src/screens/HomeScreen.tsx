/**
 * HomeScreen — the landing feed (shadcn-music "Listen Now" + Spotify home).
 * Time-based greeting, quick-pick grid, algorithmic "Made For You" shelves from
 * the recommendation engine, recently played, and album shelves.
 */

import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Play, Sparkles } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { BadgePill } from '@/components/ui/BadgePill';
import { Card } from '@/components/ui/Card';
import { Shelf } from '@/components/ui/Shelf';
import { SkeletonRow } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { colors, rounded, sizes, spacing } from '@/design/tokens';
import { featured, recentlyPlayed as seedRecent, recommended } from '@/data/catalog';
import { useSongActions } from '@/hooks/useSongActions';
import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';
import { useStudioStore } from '@/store/studioStore';
import type { Song } from '@/types';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomeScreen() {
  const { play, startRadio } = useSongActions();
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const albums = useStudioStore((s) => s.albums);
  const shelves = useRecommendationStore((s) => s.shelves);
  const shelvesLoading = useRecommendationStore((s) => s.shelvesLoading);
  const buildShelves = useRecommendationStore((s) => s.buildShelves);

  const recentRow = recents.length > 0 ? recents : seedRecent;
  const quickPicks = recommended.slice(0, 6);

  useEffect(() => {
    void buildShelves();
  }, [buildShelves]);

  return (
    <Screen padded={false}>
      {/* Header */}
      <View style={{ paddingHorizontal: spacing.base, marginBottom: spacing.lg }}>
        <Text variant="bodySm" color="body">
          {greeting()}
        </Text>
        <Text variant="displayLg" style={{ marginTop: 2 }}>
          Listen Now
        </Text>
      </View>

      {/* Quick picks — 2-col grid of compact play tiles */}
      <View style={{ paddingHorizontal: spacing.base, marginBottom: spacing.xl }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {quickPicks.map((s) => (
            <QuickPick key={s.id} song={s} onPress={() => play(s, quickPicks)} />
          ))}
        </View>
      </View>

      {/* Featured hero */}
      <View style={{ paddingHorizontal: spacing.base, marginBottom: spacing.xl }}>
        <FeaturedHero song={featured} onPlay={() => startRadio(featured)} />
      </View>

      {/* Recently played */}
      <Shelf title="Recently played" subtitle="Jump back in">
        {recentRow.map((s) => (
          <Card key={s.id} title={s.title} subtitle={s.artist} imageUri={s.thumbnail} onPress={() => play(s, recentRow)} onPlay={() => play(s, recentRow)} />
        ))}
      </Shelf>

      {/* Algorithmic shelves (Made For You / Daily Mix) */}
      {shelvesLoading && shelves.length === 0 ? (
        <View style={{ paddingHorizontal: spacing.base, gap: spacing.sm }}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : (
        shelves.map((shelf) => (
          <Shelf key={shelf.id} title={shelf.title} subtitle={shelf.subtitle}>
            {shelf.songs.map((s) => (
              <Card key={s.id} title={s.title} subtitle={s.artist} imageUri={s.thumbnail} onPress={() => play(s, shelf.songs)} onPlay={() => play(s, shelf.songs)} />
            ))}
          </Shelf>
        ))
      )}

      {/* Albums */}
      <Shelf title="Albums for you" subtitle="Hand-picked records">
        {albums.map((a) => (
          <Card
            key={a.id}
            title={a.title}
            subtitle={a.artist}
            imageUri={a.artwork}
            onPress={() => router.navigate({ pathname: '/album/[id]', params: { id: a.id } })}
            onPlay={() => play(a.tracks[0], a.tracks)}
          />
        ))}
      </Shelf>
    </Screen>
  );
}

function QuickPick({ song, onPress }: { song: Song; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play ${song.title}`}
      onPress={onPress}
      style={(s) => ({ width: '47.5%', flexGrow: 1, opacity: s.pressed ? 0.8 : 1 })}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          backgroundColor: colors.surfaceCard,
          borderRadius: rounded.md,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.hairline,
        }}>
        <Artwork uri={song.thumbnail} size={56} radius={0} />
        <Text variant="titleSm" numberOfLines={2} style={{ flex: 1, paddingRight: spacing.xs }}>
          {song.title}
        </Text>
      </View>
    </Pressable>
  );
}

function FeaturedHero({ song, onPlay }: { song: Song; onPlay: () => void }) {
  return (
    <View
      style={{
        borderRadius: rounded.xl,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.hairline,
        backgroundColor: colors.surfaceCard,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.base,
        padding: spacing.base,
      }}>
      <Artwork uri={song.thumbnail} size={96} radius={rounded.md} />
      <View style={{ flex: 1, gap: 6 }}>
        <BadgePill label="Featured" tone="accent" icon={<Sparkles size={11} color={colors.ink} />} />
        <Text variant="displaySm" numberOfLines={1}>
          {song.title}
        </Text>
        <Text variant="bodySm" color="body" numberOfLines={1}>
          {song.artist}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${song.title}`}
        onPress={onPlay}
        style={(s) => ({
          width: sizes.playButton,
          height: sizes.playButton,
          borderRadius: rounded.full,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: s.pressed ? 0.85 : 1,
        })}>
        <Play size={26} color={colors.ink} fill={colors.ink} />
      </Pressable>
    </View>
  );
}

export default HomeScreen;
