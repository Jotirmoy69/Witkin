/** SearchBox — search from the top bar. Songs appear as you type; Enter opens the full results. */

import { router } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { TextInput, View, type NativeSyntheticEvent, type TextInputKeyPressEventData } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { BarButton } from '@/components/desktop/BarButton';
import { SearchDropdown, type Hit } from '@/components/desktop/SearchDropdown';
import { useHover } from '@/components/desktop/useHover';
import { Text } from '@/components/ui/Text';
import { springs } from '@/design/motion';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useDebounce } from '@/hooks/useDebounce';
import { useSearchSuggestions } from '@/hooks/useSearchSuggestions';
import { useSongActions } from '@/hooks/useSongActions';
import { useYouTubeSearch } from '@/hooks/useYouTubeSearch';
import { useSearchBoxStore } from '@/store/searchBoxStore';
import { useStudioStore } from '@/store/studioStore';

/** Long enough that a word is typed before it is looked up. */
const SEARCH_AFTER_MS = 300;
const MOST_WORDS = 3;
const MOST_SONGS = 15;

export function SearchBox() {
  const history = useStudioStore((s) => s.searchHistory);
  const pushHistory = useStudioStore((s) => s.pushSearchHistory);
  const { play } = useSongActions();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(-1);
  const input = useRef<TextInput>(null);
  const box = useRef<View>(null);
  const { over, handlers } = useHover();

  const typed = text.trim();
  const settled = useDebounce(typed, SEARCH_AFTER_MS);
  const words = useSearchSuggestions(typed ? settled : '', MOST_WORDS);
  const { search, status, results } = useYouTubeSearch();
  useEffect(() => search(typed ? settled : ''), [typed, settled, search]);

  const hits: Hit[] = typed
    ? [
        ...words.map((item): Hit => ({ kind: 'words', words: item })),
        ...results.slice(0, MOST_SONGS).map((song): Hit => ({ kind: 'song', song })),
      ]
    : history.map((item): Hit => ({ kind: 'words', words: item, past: true }));
  // Songs of the words before stay until the new ones arrive, so the list does not blink.
  const loading = typed !== '' && results.length === 0 && status !== 'empty' && status !== 'error';
  const note =
    typed === '' || loading || results.length > 0 ? null : status === 'error' ? 'Search failed. Check your connection and try again.' : `No songs found for "${settled}".`;
  const shown = open && (typed !== '' || history.length > 0);

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (!event.ctrlKey || (event.key !== 'k' && event.key !== 'l')) return;
      event.preventDefault();
      input.current?.focus();
      setOpen(true);
    };
    window.addEventListener('keydown', focus);
    return () => window.removeEventListener('keydown', focus);
  }, []);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Element;
      // A song's own menu opens over everything; using it is not leaving the list.
      if ((box.current as unknown as Element | null)?.contains(target) || target.closest('[aria-modal="true"]')) return;
      setOpen(false);
    };
    window.addEventListener('pointerdown', outside, true);
    return () => window.removeEventListener('pointerdown', outside, true);
  }, [open]);

  const leave = () => {
    setOpen(false);
    setPicked(-1);
    input.current?.blur();
  };
  const openResults = (wanted: string) => {
    if (!wanted) return;
    setText(wanted);
    pushHistory(wanted);
    useSearchBoxStore.setState({ text: wanted });
    router.navigate('/search');
    leave();
  };
  const pick = (hit: Hit) => {
    if (hit.kind === 'words') return openResults(hit.words);
    pushHistory(typed);
    play(hit.song);
    leave();
  };
  const press = (event: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
    const { key } = event.nativeEvent;
    if (key === 'Escape') return leave();
    if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
    event.preventDefault();
    setOpen(true);
    // One step past either end is the box itself.
    const places = hits.length + 1;
    setPicked((now) => ((now + 1 + (key === 'ArrowDown' ? 1 : -1) + places) % places) - 1);
  };

  // The ring settles in, like light on glass, rather than switching on.
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.set(withSpring(focused ? 1 : 0, springs.smooth));
  }, [focused, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.get(), transform: [{ scaleX: 1.02 - ring.get() * 0.02 }] }));

  return (
    <View ref={box} style={{ flex: 1, minWidth: 0 }}>
      <View
        {...handlers}
        style={{ height: 42, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: 14, paddingRight: spacing.xxs, borderRadius: rounded.pill, backgroundColor: over || focused ? colors.surfaceStrong : colors.surfaceCard }}>
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.pill, borderWidth: 2, borderColor: colors.ink }, ringStyle]}
        />
        <Search size={18} color={focused ? colors.ink : colors.body} />
        <TextInput
          ref={input}
          value={text}
          onChangeText={(next) => {
            setText(next);
            setPicked(-1);
            setOpen(true);
          }}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onBlur={() => setFocused(false)}
          onKeyPress={press}
          onSubmitEditing={() => (hits[picked] ? pick(hits[picked]) : openResults(typed))}
          accessibilityLabel="Search for music"
          placeholder="What do you want to play?"
          placeholderTextColor={colors.muted}
          style={[
            { flex: 1, minWidth: 0, height: '100%', color: colors.ink, fontFamily: fonts.interRegular, fontSize: 15, letterSpacing: -0.23 },
            { outlineStyle: 'none' } as object,
          ]}
        />
        {text ? (
          <BarButton
            label="Clear search"
            tip="below"
            onPress={() => {
              setText('');
              setPicked(-1);
              input.current?.focus();
            }}>
            <X size={17} color={colors.body} />
          </BarButton>
        ) : !focused ? (
          <Text variant="caption" color="muted" numberOfLines={1} style={{ paddingRight: spacing.sm }}>
            Ctrl K
          </Text>
        ) : null}
      </View>
      {shown ? <SearchDropdown hits={hits} typed={typed} picked={picked} note={note} loading={loading} onPick={pick} /> : null}
    </View>
  );
}
