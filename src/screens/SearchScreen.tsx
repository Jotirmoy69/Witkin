/**
 * SearchScreen — Figma "Search" + "Search Results". A big title, a rounded pill
 * search field, after a search the Songs / Artists / Albums chips, and below them either:
 *   - idle:    "Recent" + recently-played tracks as vinyl rows
 *   - results: "Search Results" + the YouTube matches as vinyl rows
 *   - loading/empty/error: skeletons / typed states
 *
 * Search itself runs through the untouched useYouTubeSearch hook.
 */

import SvgGear from '@/assets/gear.svg';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Keyboard, ScrollView, View } from 'react-native';
import { Search as SearchIcon, TriangleAlert, X } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { SmoothInput } from '@/components/ui/SmoothInput';
import { Button, HeaderActionButton, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { SearchBrowseResults, type BrowseKind } from '@/components/ui/SearchBrowseResults';
import { SkeletonRow } from '@/components/ui/Skeleton';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useYouTubeSearch } from '@/hooks/useYouTubeSearch';
import { usePlayerStore } from '@/store/playerStore';
import { useDesktopLayout } from '@/hooks/useResponsive';
import { useSearchBoxStore } from '@/store/searchBoxStore';
import { useStudioStore } from '@/store/studioStore';

const TABS: { id: 'songs' | BrowseKind; label: string }[] = [
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
];

function Heading({ children }: { children: string }) {
  return (
    <Text variant="displaySm" style={{ paddingHorizontal: spacing.base, marginBottom: spacing.sm }}>
      {children}
    </Text>
  );
}

export function SearchScreen() {
  const { query, submittedQuery, setQuery, search, submitSearch, status, results, errorKind, errorMessage } = useYouTubeSearch();
  const pushHistory = useStudioStore((s) => s.pushSearchHistory);
  const recents = usePlayerStore((s) => s.recentlyPlayed);
  const recentRow = recents;
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('songs');
  const searched = status !== 'idle' && submittedQuery !== '';
  // Songs keeps its own states below; the other two load when their chip is picked.
  const browsing = searched && tab !== 'songs' ? tab : null;

  // The desktop layout searches from its top bar.
  const roomy = useDesktopLayout();
  // The tab bar of a phone floats over the bottom.
  const edges = roomy ? 'both' : 'top';
  const boxText = useSearchBoxStore((s) => s.text);
  useEffect(() => {
    if (roomy) search(boxText);
  }, [roomy, boxText, search]);

  useEffect(() => {
    if (!roomy && (status === 'success' || status === 'empty') && submittedQuery) pushHistory(submittedQuery);
  }, [roomy, status, submittedQuery, pushHistory]);

  const runSearch = () => {
    Keyboard.dismiss();
    submitSearch();
  };

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ paddingHorizontal: spacing.base, gap: spacing.base, marginBottom: spacing.lg }}>
        {roomy ? null : <>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="displayLg">Search</Text>
          <HeaderActionButton label="Open settings" onPress={() => router.navigate('/studio')}>
            <SvgGear color={colors.body} width={22} height={22} />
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
          <SmoothInput
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Search for music"
            placeholder="Search"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={runSearch}
            style={{ flex: 1, color: colors.ink, paddingVertical: spacing.sm, fontFamily: fonts.interRegular, fontSize: 15, letterSpacing: -0.23 }}
          />
          {query.length > 0 ? (
            <IconButton label="Clear search" size={28} onPress={() => setQuery('')}>
              <X size={18} color={colors.body} />
            </IconButton>
          ) : null}
          <Button label="Search" variant="secondary" onPress={runSearch} style={{ height: 36, alignSelf: 'center' }} />
        </View>
        </>}

        {searched ? (
          <SegmentedControl options={TABS} value={tab} onChange={setTab} />
        ) : null}
     </View>

      {browsing ? <SearchBrowseResults key={`${browsing}:${submittedQuery}`} kind={browsing} query={submittedQuery} /> : null}

      {status === 'idle' ? (
        <ScrollFade color={colors.canvas} edges={edges}>
          {(fade) => (
            <ScrollView {...fade} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 160 }}>
              <Heading>Recent</Heading>
              {recentRow.map((s) => (
                <SongRow key={s.id} song={s} />
              ))}
            </ScrollView>
          )}
        </ScrollFade>
      ) : null}

      {!browsing && status === 'loading' ? (
        <View style={{ paddingHorizontal: spacing.base, gap: spacing.xs }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : null}

      {!browsing && status === 'success' ? (
        <ScrollFade color={colors.canvas} edges={edges}>
          {(fade) => (
            <FlatList
              {...fade}
              data={results}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 160 }}
              ListHeaderComponent={<Heading>Search Results</Heading>}
              renderItem={({ item }) => <SongRow song={item} />}
            />
          )}
        </ScrollFade>
      ) : null}

      {!browsing && status === 'empty' ? (
        <EmptyState icon={<SearchIcon size={40} color={colors.muted} />} title="No results" message={`Nothing matched "${query}". Try a different search.`} />
      ) : null}

      {!browsing && status === 'error' ? (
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
