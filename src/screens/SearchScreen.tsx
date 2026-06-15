/**
 * SearchScreen — debounced YouTube music search (via the untouched
 * useYouTubeSearch hook), trending suggestions, recent history, and typed
 * empty/error states.
 */

import { useEffect } from 'react';
import { FlatList, ScrollView, TextInput, View } from 'react-native';
import { Radio, Search as SearchIcon, TriangleAlert, X } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SkeletonRow } from '@/components/ui/Skeleton';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { searchSuggestions } from '@/data/musicLibrary';
import { useYouTubeSearch } from '@/hooks/useYouTubeSearch';
import { useStudioStore } from '@/store/studioStore';

export function SearchScreen() {
  const { query, setQuery, status, results, errorKind, errorMessage } = useYouTubeSearch();
  const history = useStudioStore((s) => s.searchHistory);
  const pushHistory = useStudioStore((s) => s.pushSearchHistory);
  const clearHistory = useStudioStore((s) => s.clearSearchHistory);

  // Record a search term once results land.
  useEffect(() => {
    if (status === 'success' && query.trim()) pushHistory(query.trim());
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ paddingHorizontal: spacing.base, gap: spacing.base }}>
        <Text variant="displayLg">Search</Text>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: colors.surfaceCard,
            borderRadius: rounded.md,
            borderWidth: 1,
            borderColor: colors.hairline,
            paddingHorizontal: spacing.sm,
          }}>
          <SearchIcon size={20} color={colors.body} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Songs, artists, moods…"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={{ flex: 1, color: colors.ink, paddingVertical: spacing.sm, fontFamily: 'Inter_400Regular', fontSize: 15 }}
          />
          {query.length > 0 ? (
            <IconButton label="Clear" size={28} onPress={() => setQuery('')}>
              <X size={18} color={colors.body} />
            </IconButton>
          ) : null}
        </View>
      </View>

      {/* Idle: trending + history */}
      {status === 'idle' ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.base, gap: spacing.lg }}>
          <View>
            <SectionHeader title="Trending" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {searchSuggestions.map((term) => (
                <Chip key={term} label={term} icon={<Radio size={14} color={colors.body} />} onPress={() => setQuery(term)} />
              ))}
            </View>
          </View>

          {history.length > 0 ? (
            <View>
              <SectionHeader title="Recent searches" actionLabel="Clear" onAction={clearHistory} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {history.map((term) => (
                  <Chip key={term} label={term} onPress={() => setQuery(term)} />
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>
      ) : null}

      {/* Loading */}
      {status === 'loading' ? (
        <View style={{ padding: spacing.base, gap: spacing.xs }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : null}

      {/* Results */}
      {status === 'success' ? (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingVertical: spacing.xs, paddingBottom: 160 }}
          renderItem={({ item }) => <SongRow song={item} context={results} />}
        />
      ) : null}

      {/* Empty */}
      {status === 'empty' ? (
        <EmptyState icon={<SearchIcon size={40} color={colors.muted} />} title="No results" message={`Nothing matched "${query}". Try a different search.`} />
      ) : null}

      {/* Error */}
      {status === 'error' ? (
        <EmptyState
          icon={<TriangleAlert size={40} color={colors.semanticError} />}
          title={errorKind === 'missingKey' ? 'API key missing' : errorKind === 'quota' ? 'Search unavailable' : 'Connection problem'}
          message={errorMessage ?? 'Something went wrong.'}
        />
      ) : null}
    </Screen>
  );
}

export default SearchScreen;
