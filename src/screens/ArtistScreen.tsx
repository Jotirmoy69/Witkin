/**
 * ArtistScreen — artist detail: header with avatar + verified badge, follow,
 * play top tracks, and a similar-artists row (drawn from the artist graph).
 */

import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { BadgeCheck, ChevronLeft, Play, Radio } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { Button, IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function ArtistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const artist = useStudioStore((s) => s.artists.find((a) => a.id === id));
  const followed = useStudioStore((s) => s.followedArtists);
  const toggleFollow = useStudioStore((s) => s.toggleArtistFollow);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const { startRadio } = useSongActions();

  if (!artist) {
    return <EmptyState title="Artist not found" actionLabel="Go back" onAction={() => router.back()} />;
  }

  const isFollowed = followed.includes(artist.id);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
          <ChevronLeft size={26} color={colors.ink} />
        </IconButton>

        <View style={{ alignItems: 'center', gap: spacing.xs, marginVertical: spacing.base }}>
          <Artwork uri={artist.image} size={128} radius={64} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm }}>
            <Text variant="displayMd">{artist.name}</Text>
            {artist.verified ? <BadgeCheck size={22} color={colors.accent} /> : null}
          </View>
          <Text variant="bodySm" color="body" style={{ textAlign: 'center', maxWidth: 420 }}>
            {artist.bio}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
          <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => playQueue(artist.topTracks, 0)} />
          <Button label={isFollowed ? 'Following' : 'Follow'} variant={isFollowed ? 'secondary' : 'outline'} onPress={() => toggleFollow(artist.id)} />
          <IconButton label="Artist radio" onPress={() => startRadio(artist.topTracks[0])}>
            <Radio size={22} color={colors.body} />
          </IconButton>
        </View>

        <SectionHeader title="Popular" />
      </View>

      {artist.topTracks.map((track, i) => (
        <SongRow key={track.id} song={track} context={artist.topTracks} index={i + 1} />
      ))}

      <View style={{ paddingHorizontal: spacing.base, marginTop: spacing.lg }}>
        <SectionHeader title="Fans also like" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {artist.similarArtists.map((name) => (
            <Chip key={name} label={name} onPress={() => router.navigate({ pathname: '/search' })} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

export default ArtistScreen;
