/** DesktopChrome — everything around the page in the desktop layout, and the springs that move it. */

import { usePathname } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigLyrics } from '@/components/desktop/BigLyrics';
import { LibraryPanel } from '@/components/desktop/LibraryPanel';
import { NowPanel } from '@/components/desktop/NowPanel';
import { NudgeHost } from '@/components/desktop/NudgeHost';
import { PlayerBar } from '@/components/desktop/PlayerBar';
import { ResizeHandle } from '@/components/desktop/ResizeHandle';
import { TopBar } from '@/components/desktop/TopBar';
import { useShortcuts } from '@/components/desktop/useShortcuts';
import { paintFrame } from '@/components/layout/ThemeReveal';
import { rubberband, springs } from '@/design/motion';
import { colors, shadows } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { setFullScreen } from '@/desktop/fullScreen';
import { clamp, libraryWidth, panelFloats, panelRoom, SHELL } from '@/desktop/shell';
import { usePlayerStore } from '@/store/playerStore';
import { useShellStore } from '@/store/shellStore';

/** Follows the pointer inside the limits and pulls back past them. */
const held = (width: number, { min, max }: { min: number; max: number }) =>
  width < min ? min - rubberband(min - width, min) : width > max ? max + rubberband(width - max, max) : width;

/** How long a closing panel keeps its content: until it has left. */
const LEAVING_MS = 450;

export function DesktopChrome() {
  useShortcuts();
  const { width: windowWidth } = useWindowDimensions();
  const { library, collapsed, panel, panelSize, setCollapsed } = useShellStore();
  const bigLyrics = useShellStore((s) => s.bigLyrics);
  const song = usePlayerStore((s) => s.currentSong());
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const narrow = windowWidth < SHELL.narrow;
  /** No room for more than its covers, whatever was chosen. */
  const room = windowWidth - (panel ? panelSize : 0) - SHELL.gap * 4 - SHELL.page;
  const forced = narrow || (panel !== null && (windowWidth < SHELL.tight || library > room));
  const folded = forced || collapsed;

  // Over the page, the panel would hide the one just opened.
  useLayoutEffect(() => {
    panelFloats.set(narrow);
    if (narrow) useShellStore.setState({ panel: null });
  }, [narrow, pathname]);

  // A page opened from the full-size lyrics or the player would be behind them.
  useEffect(() => {
    setFullScreen(false);
    useShellStore.setState({ bigLyrics: false });
  }, [pathname]);

  // The tab on show, kept while the panel slides away.
  const [tab, setTab] = useState(panel);
  if (panel && panel !== tab) setTab(panel);
  useEffect(() => {
    if (panel) return;
    const timer = setTimeout(() => setTab(null), LEAVING_MS);
    return () => clearTimeout(timer);
  }, [panel]);

  // The first placement is not a change, so nothing slides on opening the app.
  const placed = useRef(false);
  useEffect(() => {
    const left = folded ? SHELL.collapsed : library;
    const right = panel ? panelSize + SHELL.gap : 0;
    libraryWidth.set(placed.current ? withSpring(left, springs.smooth) : left);
    panelRoom.set(placed.current ? withSpring(right, springs.smooth) : right);
    placed.current = true;
  }, [folded, library, panel, panelSize]);

  // Mounted again when the theme changes, so this runs once for each.
  useEffect(paintFrame, []);

  const left = useAnimatedStyle(() => ({ width: libraryWidth.get() }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: panelSize + SHELL.gap - panelRoom.get() }] }));

  const dragLibrary = (width: number) => {
    const fold = width < SHELL.library.snap;
    if (fold !== collapsed) setCollapsed(fold);
    if (!fold) libraryWidth.set(held(width, SHELL.library));
  };
  const dropLibrary = () => {
    if (useShellStore.getState().collapsed) return;
    const width = clamp(libraryWidth.get(), SHELL.library.min, Math.max(SHELL.library.min, Math.min(SHELL.library.max, room)));
    libraryWidth.set(withSpring(width, springs.sheet));
    useShellStore.setState({ library: width });
  };
  // The panel's own width follows too, so its content is never cut off mid-drag.
  const dragPanel = (width: number) => {
    const size = clamp(width, SHELL.panel.min, SHELL.panel.max);
    panelRoom.set(size + SHELL.gap);
    useShellStore.setState({ panelSize: size });
  };

  const box = { position: 'absolute', top: SHELL.top + insets.top, bottom: SHELL.player + insets.bottom } as const;
  const card = { flex: 1, borderRadius: SHELL.radius, overflow: 'hidden', backgroundColor: colors.canvas } as const;

  return (
    <>
      <Animated.View style={[box, { left: SHELL.gap }, left]}>
        <View style={card}>
          <LibraryPanel collapsed={folded} fixed={forced} />
        </View>
        {isDesktop && !forced ? <ResizeHandle label="Resize the library" side="right" start={() => libraryWidth.get()} onDrag={dragLibrary} onEnd={dropLibrary} /> : null}
      </Animated.View>
      {tab ? (
        <Animated.View style={[box, { right: SHELL.gap, width: panelSize }, narrow && { borderRadius: SHELL.radius, ...shadows.float }, right]}>
          <View style={card}>
            <NowPanel tab={tab} width={panelSize} />
          </View>
          {isDesktop ? <ResizeHandle label="Resize the side panel" side="left" start={() => panelSize} onDrag={dragPanel} onEnd={() => {}} /> : null}
        </Animated.View>
      ) : null}
      {/* After the panels, so the names of its buttons show over them. */}
      <TopBar />
      {song && bigLyrics ? <BigLyrics song={song} /> : null}
      <PlayerBar />
      <NudgeHost />
    </>
  );
}
