/** The "Artists" and "Albums" results of a search, as a grid of covers. */

import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { Search as SearchIcon, TriangleAlert } from 'lucide-react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { MediaCard } from '@/components/ui/MediaCard';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { SkeletonRow } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useBrowse } from '@/hooks/useBrowse';
import { useDesktopLayout } from '@/hooks/useResponsive';
import { searchAlbums, searchArtists } from '@/sources/youtubeBrowse';
import { useBusy } from '@/store/busyStore';

export type BrowseKind = 'artists' | 'albums';

interface Card {
  id: string;
  title: string;
  subtitle: string;
  image: string;
}

async function load(kind: BrowseKind, query: string, signal: AbortSignal): Promise<Card[]> {
  if (kind === 'artists') {
    const artists = await searchArtists(query, signal);
    return artists.map((a) => ({ id: a.id, title: a.name, subtitle: a.subtitle, image: a.image }));
  }
  const albums = await searchAlbums(query, signal);
  return albums.map((a) => ({
    id: a.id,
    title: a.title,
    // "Album" goes without saying here; singles and EPs are worth telling apart.
    subtitle: [a.type === 'Album' ? '' : a.type, a.artist, a.year].filter(Boolean).join(' • '),
    image: a.artwork,
  }));
}

/** Give it a `key` of kind and query, so one search never shows another's state. */
export function SearchBrowseResults({ kind, query }: { kind: BrowseKind; query: string }) {
  const { data, error, retry } = useBrowse(`search-${kind}:${query}`, (signal) => load(kind, query, signal));
  const [width, setWidth] = useState(0);
  // The tab bar of a phone floats over the bottom.
  const roomy = useDesktopLayout();
  useBusy('browse-search', !data && !error ? 'Searching' : null);

  const columns = Math.max(2, Math.floor(width / 166));
  const size = Math.floor((width - 2 * spacing.base - (columns - 1) * spacing.md) / columns);

  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert size={40} color={colors.semanticError} />}
        title="Connection problem"
        message={error}
        actionLabel="Try again"
        onAction={retry}
      />
    );
  }

  if (data?.length === 0) {
    return <EmptyState icon={<SearchIcon size={40} color={colors.muted} />} title="No results" message={`No ${kind} matched "${query}".`} />;
  }

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {!data ? (
        <View accessibilityLabel="Loading" style={{ paddingHorizontal: spacing.base, gap: spacing.xs }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : width > 0 ? (
        <ScrollFade
          // The number of columns cannot change on a mounted list.
          key={columns}
          color={colors.canvas}
          edges={roomy ? 'both' : 'top'}>
          {(fade) => (
            <FlatList
              {...fade}
              data={data}
              numColumns={columns}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 160 }}
              columnWrapperStyle={{ gap: spacing.md, paddingHorizontal: spacing.base, marginBottom: spacing.base }}
              ListHeaderComponent={
                <Text variant="displaySm" style={{ paddingHorizontal: spacing.base, marginBottom: spacing.sm }}>
                  Search Results
                </Text>
              }
              renderItem={({ item }) => (
                <MediaCard
                  title={item.title}
                  subtitle={item.subtitle}
                  image={item.image}
                  round={kind === 'artists'}
                  size={size}
                  onPress={() =>
                    router.push({ pathname: kind === 'artists' ? '/artist/[id]' : '/album/[id]', params: { id: item.id } })
                  }
                />
              )}
            />
          )}
        </ScrollFade>
      ) : null}
    </View>
  );
}
