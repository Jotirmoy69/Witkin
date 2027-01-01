/** SearchBox — search from the top bar. Songs appear as you type; Enter opens the full results. */

import { useEffect, useRef } from 'react';
import { View, type NativeSyntheticEvent, type TextInputKeyPressEventData } from 'react-native';

import { SearchDropdown } from '@/components/desktop/SearchDropdown';
import { SearchField } from '@/components/desktop/SearchField';
import { setFullScreen } from '@/desktop/fullScreen';
import { useSearchBox } from '@/hooks/useSearchBox';
import { useShellStore } from '@/store/shellStore';

export function SearchBox() {
  const search = useSearchBox();
  const { input, open, setOpen, setPicked, leave, hits, list } = search;
  const box = useRef<View>(null);

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (!event.ctrlKey || (event.key !== 'k' && event.key !== 'l')) return;
      event.preventDefault();
      // The full-size lyrics lie over the box.
      setFullScreen(false);
      useShellStore.setState({ bigLyrics: false });
      input.current?.focus();
      (input.current as unknown as HTMLInputElement | null)?.select();
      setOpen(true);
    };
    // Early: the text field keeps the keys pressed in it to itself.
    window.addEventListener('keydown', focus, true);
    return () => window.removeEventListener('keydown', focus, true);
  }, [input, setOpen]);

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
  }, [open, setOpen]);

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

  return (
    <View ref={box} style={{ flex: 1, minWidth: 0 }}>
      <SearchField box={search} onKeyPress={press} />
      {list ? <SearchDropdown {...list} /> : null}
    </View>
  );
}
