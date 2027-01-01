/**
 * Which of the app's shapes this window gets: the desktop layout (the Windows app,
 * and tablets), a nav rail on other wide windows, or the phone's tab bar. In the
 * desktop layout a screen sits between two panels, so it is given the width of its
 * pane instead of the window's.
 */

import { createContext, useContext } from 'react';
import { Dimensions, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

import { WIDE_BREAKPOINT } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';

/** Android's own line between a phone and a tablet, measured on the short side. */
const TABLET_SIDE = 600;
/** A tablet's window split in two can be too low for the bars, a page and a panel. */
const ROOMY_HEIGHT = 480;

export interface Responsive {
  width: number;
  isWide: boolean;
}

export const PaneWidth = createContext<number | null>(null);
/** The window's own insets, for what covers the whole window from inside a pane, which has none. */
export const WindowInsets = createContext<EdgeInsets | null>(null);

/** Whether this window gets the desktop layout. It can change, as tablets split their screen. */
export function useDesktopLayout(): boolean {
  const { width, height } = useWindowDimensions();
  if (isDesktop) return true;
  if (Platform.OS === 'web') return false;
  const screen = Dimensions.get('screen');
  return Math.min(screen.width, screen.height) >= TABLET_SIDE && width >= TABLET_SIDE && height >= ROOMY_HEIGHT;
}

export function useResponsive(): Responsive {
  const { width } = useWindowDimensions();
  const pane = useContext(PaneWidth);
  const roomy = useDesktopLayout();
  return { width: pane ?? width, isWide: roomy || width >= WIDE_BREAKPOINT };
}

export function useWindowInsets(): EdgeInsets {
  const here = useSafeAreaInsets();
  return useContext(WindowInsets) ?? here;
}
