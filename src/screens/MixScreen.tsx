/** MixScreen — a YouTube Music playlist or chart: play, shuffle and its songs. */

import { TopFade } from '@/components/ui/TopFade';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Play, Shuffle } from 'lucide-react-native';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toSong } from '@/api/youtube';
import { Artwork } from '@/components/ui/Artwork';
import { BrowsePage } from '@/components/ui/BrowsePage';
import { Button, IconButton } from '@/components/ui/Button';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useBrowse } from '@/hooks/useBrowse';
import { useSongActions } from '@/hooks/useSongActions';
import { shuffled } from '@/lib/utils';
import { getPlaylist } from '@/sources/youtubeDiscover';

export function MixScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { play } = useSongActions();
  const { data, error, retry } = useBrowse(`mix:${id}`, (signal) => getPlaylist(id, signal));

  if (!data) return <BrowsePage error={error} onRetry={retry} />;

  const songs = data.tracks.map(toSong);

  return (
    <>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}
        data={songs}
        keyExtractor={(song) => song.id}
        initialNumToRender={8}
        windowSize={7}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: spacing.base }}>
            <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
              <ChevronLeft size={26} color={colors.ink} />
            </IconButton>
            <View style={{ alignItems: 'center', gap: spacing.xs, marginVertical: spacing.base }}>
              <Artwork uri={data.artwork} size={200} />
              <Text variant="displayMd" style={{ textAlign: 'center', marginTop: spacing.sm }}>
                {data.title}
              </Text>
              <Text variant="caption" color="muted" style={{ textAlign: 'center' }}>
                {data.subtitle}
              </Text>
              {data.description ? (
                <Text variant="bodySm" color="body" numberOfLines={3} style={{ textAlign: 'center', maxWidth: 420 }}>
                  {data.description}
                </Text>
              ) : null}
            </View>
            {songs.length > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.base }}>
                <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => play(songs[0], songs)} />
                <Button
                  label="Shuffle"
                  variant="outline"
                  icon={<Shuffle size={16} color={colors.ink} />}
                  onPress={() => {
                    const mixed = shuffled(songs);
                    play(mixed[0], mixed);
                  }}
                />
              </View>
            ) : (
              <Text variant="bodySm" color="body">
                No songs in this playlist can be played.
              </Text>
            )}
          </View>
        }
        renderItem={({ item }) => <SongRow song={item} context={songs} />}
      />
      <TopFade />
    </>
  );
}

export default MixScreen;
