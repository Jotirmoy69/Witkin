/** The desktop layout's frame, on Windows and on tablets: its sizes, and the widths the panels share while they move. */

import { makeMutable } from 'react-native-reanimated';
import type { ViewStyle } from 'react-native';

import { isDesktop } from '@/desktop/bridge';

export const SHELL = {
  gap: 8,
  top: 56,
  player: 76,
  radius: 14,
  collapsed: 72,
  /** Dragged narrower than `snap`, the library folds down to its covers. */
  library: { min: 240, max: 420, snap: 170, start: 288 },
  panel: { min: 280, max: 420, start: 320 },
  /** The least the page keeps between the two; wider panels fold the library. */
  page: 400,
  /** Below this window width an open side panel folds the library. */
  tight: 1120,
  /** Below this, as on a tablet held upright, the library stays folded and the panel lies over the page. */
  narrow: 900,
  /** The minimise, maximise and close buttons Windows draws over the corner. */
  windowButtons: 146,
} as const;

/** Read by the panels and the page between them, so all three move as one. */
export const libraryWidth = makeMutable<number>(SHELL.library.start);
/** The room taken on the right, gap included; 0 when the panel is closed. */
export const panelRoom = makeMutable<number>(0);
/** The panel lies over the page instead of pushing it aside. */
export const panelFloats = makeMutable(false);

/** A small island in the top bar, such as a download: 1 while it is there, and half its width. */
export const barIsland = { shown: makeMutable(0), half: makeMutable(0) };

/** Where the pointer last went down: menus grow out of it. */
export const pointer = { x: 0, y: 0 };

/** Style keys only the desktop app has, such as cursors and window dragging. */
export const desktopStyle = (style: Record<string, string | number>) =>
  (isDesktop ? style : null) as ViewStyle;

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
