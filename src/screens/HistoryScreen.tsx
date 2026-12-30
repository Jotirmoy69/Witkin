/** HistoryScreen — every recently played song; Home shows only the latest few. */

import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { TopFade } from '@/components/ui/TopFade';
import { colors, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';

export function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const songs = usePlayerStore((s) => s.recentlyPlayed);

  return (
    <>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}
        data={songs}
        keyExtractor={(song) => song.id}
        renderItem={({ item }) => <SongRow song={item} context={songs} />}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: spacing.base, marginBottom: spacing.base }}>
            <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
              <ChevronLeft size={26} color={colors.ink} />
            </IconButton>
            <Text variant="displayMd" style={{ marginTop: spacing.base }}>
              History
            </Text>
            <Text variant="caption" color="muted">
              {songs.length} {songs.length === 1 ? 'song' : 'songs'}
            </Text>
          </View>
        }
        ListEmptyComponent={<EmptyState title="No history yet" message="Songs you play will show up here." />}
      />
      <TopFade />
    </>
  );
}

export default HistoryScreen;
