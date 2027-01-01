/** SearchBox — search from a tablet's top bar. The Windows app's, with its keys, is in SearchBox.web.tsx. */

import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { SearchDropdown } from '@/components/desktop/SearchDropdown';
import { FIELD_HEIGHT, SearchField } from '@/components/desktop/SearchField';
import { useSearchBox } from '@/hooks/useSearchBox';

const MAX_WIDTH = 560;

/** Where the box sits in the window. */
export interface SearchBoxProps {
  top?: number;
  left?: number;
  right?: number;
}

export function SearchBox({ top = 0, left = 0, right = 0 }: SearchBoxProps) {
  const search = useSearchBox();
  const { input, open, setOpen, list } = search;

  useEffect(() => {
    if (!open) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      input.current?.blur();
      return true;
    });
    return () => back.remove();
  }, [open, setOpen, input]);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {open ? <Pressable accessibilityRole="button" accessibilityLabel="Close search" onPress={search.leave} style={StyleSheet.absoluteFill} /> : null}
      {/* As tall as the window while the list is open: Android scrolls nothing that hangs out of its parent. */}
      <View pointerEvents="box-none" style={[{ position: 'absolute', top, left, right, maxWidth: MAX_WIDTH }, list ? { bottom: 0 } : { height: FIELD_HEIGHT }]}>
        <SearchField box={search} />
        {list ? <SearchDropdown {...list} /> : null}
      </View>
    </View>
  );
}
