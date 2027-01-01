/** What the search box in the top bar knows: the words in it, what to offer for them, and what picking does. */

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { TextInput } from 'react-native';

import type { Hit } from '@/components/desktop/SearchDropdown';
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

export function useSearchBox() {
  const history = useStudioStore((s) => s.searchHistory);
  const pushHistory = useStudioStore((s) => s.pushSearchHistory);
  const { play } = useSongActions();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(-1);
  const input = useRef<TextInput>(null);

  const typed = text.trim();
  const settled = useDebounce(typed, SEARCH_AFTER_MS);
  const words = useSearchSuggestions(typed ? settled : '', MOST_WORDS);
  const { search, status, results } = useYouTubeSearch(true);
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

  return {
    input,
    focused,
    open,
    setOpen,
    picked,
    setPicked,
    leave,
    hits,
    clear: () => {
      setText('');
      setPicked(-1);
      input.current?.focus();
    },
    /** For the text field. */
    field: {
      ref: input,
      value: text,
      onChangeText: (next: string) => {
        setText(next);
        setPicked(-1);
        setOpen(true);
      },
      onFocus: () => {
        setFocused(true);
        setOpen(true);
      },
      onBlur: () => setFocused(false),
      onSubmitEditing: () => (hits[picked] ? pick(hits[picked]) : openResults(typed)),
      accessibilityLabel: 'Search for music',
      placeholder: 'What do you want to play?',
    },
    /** For the list under it; null while there is nothing to show. */
    list: shown ? { hits, typed, picked, note, loading, onPick: pick } : null,
  };
}
