/**
 * useResponsive — width-based breakpoint helper. Drives the app shell choice:
 * a desktop left nav rail at/above WIDE_BREAKPOINT, the floating tab bar below.
 * In the desktop app a screen sits between two panels, so it is given the width
 * of its pane instead of the window's.
 */

import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';

import { WIDE_BREAKPOINT } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';

export interface Responsive {
  width: number;
  isWide: boolean;
}

export const PaneWidth = createContext<number | null>(null);

export function useResponsive(): Responsive {
  const { width } = useWindowDimensions();
  const pane = useContext(PaneWidth);
  return { width: pane ?? width, isWide: isDesktop || width >= WIDE_BREAKPOINT };
}
