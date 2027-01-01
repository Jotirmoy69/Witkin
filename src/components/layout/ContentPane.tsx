/**
 * ContentPane — where the pages go: the whole screen on phones, less the nav rail on
 * wide windows, and a card between the side panels in the desktop layout. One tree for
 * all of them, so the page stays open when a tablet splits its screen.
 */

import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, sizes } from '@/design/tokens';
import { libraryWidth, panelFloats, panelRoom, SHELL } from '@/desktop/shell';
import { PaneWidth, useDesktopLayout, useResponsive, WindowInsets } from '@/hooks/useResponsive';
import { useStudioStore } from '@/store/studioStore';

/** Pages lay themselves out again once a panel has stopped, not on every frame of it. */
const SETTLED_MS = 60;
/** The bars around the pane keep clear of the status bar for it. */
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export function ContentPane({ children }: { children: React.ReactNode }) {
  // The compiler would keep the old colours: it cannot see the palette change.
  'use no memo';
  useStudioStore((s) => s.settings.darkMode);
  const roomy = useDesktopLayout();
  const { isWide } = useResponsive();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const sides = useAnimatedStyle(
    () =>
      roomy
        ? { left: libraryWidth.get() + SHELL.gap * 2, right: (panelFloats.get() ? 0 : panelRoom.get()) + SHELL.gap }
        : { left: 0, right: 0 },
    [roomy],
  );
  const frame = roomy
    ? { top: SHELL.top + insets.top, bottom: SHELL.player + insets.bottom, borderRadius: SHELL.radius, overflow: 'hidden' as const }
    : { top: 0, bottom: 0, paddingLeft: isWide ? sizes.navRailWidth : 0 };

  return (
    <View style={{ flex: 1, backgroundColor: roomy ? colors.frame : colors.canvas }}>
      <Animated.View
        onLayout={(e) => {
          if (!roomy) return;
          const next = Math.round(e.nativeEvent.layout.width);
          clearTimeout(timer.current);
          if (width === null) setWidth(next);
          else timer.current = setTimeout(() => setWidth(next), SETTLED_MS);
        }}
        style={[{ position: 'absolute', backgroundColor: colors.canvas }, frame, sides]}>
        <WindowInsets.Provider value={insets}>
          <SafeAreaInsetsContext.Provider value={roomy ? NO_INSETS : insets}>
            <PaneWidth.Provider value={roomy ? width : null}>{children}</PaneWidth.Provider>
          </SafeAreaInsetsContext.Provider>
        </WindowInsets.Provider>
      </Animated.View>
    </View>
  );
}
