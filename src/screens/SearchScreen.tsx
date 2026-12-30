/**
 * SearchScreen — Figma "Search" + "Search Results". A big title, a rounded pill
 * search field, and below it either:
 *   - idle:    "Recent" + recently-played tracks as vinyl rows
 *   - results: "Search Results" + the YouTube matches as vinyl rows
 *   - loading/empty/error: skeletons / typed states
 *
 * Search itself runs through the untouched useYouTubeSearch hook.
 */

import { router } from 'expo-router';
import { useEffect } from 'react';
import { FlatList, Keyboard, ScrollView, TextInput, View } from 'react-native';
import { Search as SearchIcon, SlidersHorizontal, TriangleAlert, X } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { Button, HeaderActionButton, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonRow } from '@/components/ui/Skeleton';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useYouTubeSearch } from '@/hooks/useYouTubeSearch';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { recentlyPlayed as seedRecent } from '@/data/catalog';

function Heading({ children }: { children: string }) {
  return (
    <Text variant="displaySm" style={{ paddingHorizontal: spacing.base, marginBottom: spacing.sm }}>
      {children}
    </Text>
  );
}

export function SearchScreen() {
  const { query, submittedQuery, setQuery, submitSearch, status, results, errorKind, errorMessage } = useYouTubeSearch();
  const pushHistory = useStudioStore((s) => s.pushSearchHistory);
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const recentRow = recents.length > 0 ? recents : seedRecent;

  useEffect(() => {
    if ((status === 'success' || status === 'empty') && submittedQuery) pushHistory(submittedQuery);
  }, [status, submittedQuery, pushHistory]);

  const runSearch = () => {
    Keyboard.dismiss();
    submitSearch();
  };

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ paddingHorizontal: spacing.base, gap: spacing.base, marginBottom: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="displayLg">Search</Text>
          <HeaderActionButton label="Open settings" onPress={() => router.navigate('/studio')}>
            <SlidersHorizontal size={22} color={colors.body} />
          </HeaderActionButton>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: colors.surfaceCard,
            borderRadius: rounded.pill,
            borderWidth: 0.5,
            borderColor: colors.hairlineStrong,
            paddingLeft: spacing.base,
            // Matches the gap above and below the button.
            paddingRight: 5,
            shadowColor: '#000',
            shadowOpacity: 0.05,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 2,
          }}>
          <SearchIcon size={20} color={colors.body} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Search for music"
            placeholder="Search"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={runSearch}
            style={{ flex: 1, color: colors.ink, paddingVertical: spacing.sm, fontFamily: fonts.interRegular, fontSize: 15 }}
          />
          {query.length > 0 ? (
            <IconButton label="Clear search" size={28} onPress={() => setQuery('')}>
              <X size={18} color={colors.body} />
            </IconButton>
          ) : null}
          <Button label="Search" variant="secondary" onPress={runSearch} style={{ height: 36, alignSelf: 'center' }} />
        </View>
     </View>

      {status === 'idle' ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 160 }}>
          <Heading>Recent</Heading>
          {recentRow.map((s) => (
            <SongRow key={s.id} song={s} context={recentRow} />
          ))}
        </ScrollView>
      ) : null}

      {status === 'loading' ? (
        <View style={{ paddingHorizontal: spacing.base, gap: spacing.xs }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : null}

      {status === 'success' ? (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 160 }}
          ListHeaderComponent={<Heading>Search Results</Heading>}
          renderItem={({ item }) => <SongRow song={item} context={results} />}
        />
      ) : null}

      {status === 'empty' ? (
        <EmptyState icon={<SearchIcon size={40} color={colors.muted} />} title="No results" message={`Nothing matched "${query}". Try a different search.`} />
      ) : null}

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
