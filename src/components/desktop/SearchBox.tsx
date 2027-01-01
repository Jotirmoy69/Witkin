/** SearchBox — search from a tablet's top bar. The Windows app's, with its keys, is in SearchBox.web.tsx. */

import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { SearchDropdown } from '@/components/desktop/SearchDropdown';
import { FIELD_HEIGHT, SearchField } from '@/components/desktop/SearchField';
import { spacing } from '@/design/tokens';
import { barIsland } from '@/desktop/shell';
import { useSearchBox } from '@/hooks/useSearchBox';

const MAX_WIDTH = 560;
/** Still room for a few letters. */
const MIN_WIDTH = 160;

/** Where the box sits in the window. */
export interface SearchBoxProps {
  top?: number;
  left?: number;
  right?: number;
}

export function SearchBox({ top = 0, left = 0, right = 0 }: SearchBoxProps) {
  const search = useSearchBox();
  const { input, open, setOpen, list } = search;

  // It gives way to the island in the middle of the bar, as the Windows app's does.
  const { width } = useWindowDimensions();
  const end = left + Math.min(MAX_WIDTH, width - left - right);
  const room = useAnimatedStyle(() => {
    const beside = Math.max(left + MIN_WIDTH, width / 2 - barIsland.half.get() - spacing.sm);
    return { paddingRight: Math.max(0, end - beside) * barIsland.shown.get() };
  }, [width, left, end]);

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
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', top, left, right, maxWidth: MAX_WIDTH }, list ? { bottom: 0 } : { height: FIELD_HEIGHT }, room]}>
        <SearchField box={search} />
        {/* Hangs from the edges of the whole box, so it stays as wide while the field makes room. */}
        {list ? <SearchDropdown {...list} /> : null}
      </Animated.View>
    </View>
  );
}
