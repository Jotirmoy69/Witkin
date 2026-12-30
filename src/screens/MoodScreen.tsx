/** MoodScreen — the playlists of one mood or genre, a shelf per theme. */

import { TopFade } from '@/components/ui/TopFade';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrowsePage } from '@/components/ui/BrowsePage';
import { IconButton } from '@/components/ui/Button';
import { MediaCard } from '@/components/ui/MediaCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useBrowse } from '@/hooks/useBrowse';
import { getMoodPlaylists } from '@/sources/youtubeDiscover';

export function MoodScreen() {
  const { params, title } = useLocalSearchParams<{ params: string; title?: string }>();
  const insets = useSafeAreaInsets();
  const { data, error, retry } = useBrowse(`mood:${params}`, (signal) => getMoodPlaylists(params, signal));

  if (!data) return <BrowsePage error={error} onRetry={retry} />;

  return (
    <>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}
        data={data}
        keyExtractor={(shelf, i) => `${shelf.title}-${i}`}
        initialNumToRender={3}
        windowSize={5}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: spacing.base, marginBottom: spacing.base }}>
            <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
              <ChevronLeft size={26} color={colors.ink} />
            </IconButton>
            <Text variant="displayMd">{title}</Text>
          </View>
        }
        renderItem={({ item: shelf }) => (
          <View style={{ marginBottom: spacing.xl }}>
            <View style={{ paddingHorizontal: spacing.base }}>
              <SectionHeader title={shelf.title} />
            </View>
            <FlatList
              horizontal
              data={shelf.playlists}
              keyExtractor={(p) => p.id}
              initialNumToRender={3}
              windowSize={5}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.base, gap: spacing.base }}
              renderItem={({ item }) => (
                <MediaCard
                  title={item.title}
                  subtitle={item.subtitle}
                  image={item.artwork}
                  onPress={() => router.push({ pathname: '/mix/[id]', params: { id: item.id } })}
                />
              )}
            />
          </View>
        )}
      />
      <TopFade />
    </>
  );
}

export default MoodScreen;
