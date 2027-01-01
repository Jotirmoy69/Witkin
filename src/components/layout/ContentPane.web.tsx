/** ContentPane — where the pages go. In the desktop app, a card between the side panels. */

import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { colors, sizes } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { libraryWidth, panelRoom, SHELL } from '@/desktop/shell';
import { PaneWidth, useResponsive } from '@/hooks/useResponsive';
import { useStudioStore } from '@/store/studioStore';

/** Pages lay themselves out again once a panel has stopped, not on every frame of it. */
const SETTLED_MS = 60;

function BrowserPane({ children }: { children: React.ReactNode }) {
  const { isWide } = useResponsive();
  return <View style={{ flex: 1, paddingLeft: isWide ? sizes.navRailWidth : 0 }}>{children}</View>;
}

function DesktopPane({ children }: { children: React.ReactNode }) {
  // The compiler would keep the old colours: it cannot see the palette change.
  'use no memo';
  useStudioStore((s) => s.settings.darkMode);
  const [width, setWidth] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const sides = useAnimatedStyle(() => ({ left: libraryWidth.get() + SHELL.gap * 2, right: panelRoom.get() + SHELL.gap }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.frame }}>
      <Animated.View
        onLayout={(e) => {
          const next = Math.round(e.nativeEvent.layout.width);
          clearTimeout(timer.current);
          if (width === null) setWidth(next);
          else timer.current = setTimeout(() => setWidth(next), SETTLED_MS);
        }}
        style={[{ position: 'absolute', top: SHELL.top, bottom: SHELL.player, borderRadius: SHELL.radius, overflow: 'hidden', backgroundColor: colors.canvas }, sides]}>
        <PaneWidth.Provider value={width}>{children}</PaneWidth.Provider>
      </Animated.View>
    </View>
  );
}

export const ContentPane = isDesktop ? DesktopPane : BrowserPane;
