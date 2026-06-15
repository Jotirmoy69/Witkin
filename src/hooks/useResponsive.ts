/**
 * useResponsive — width-based breakpoint helper. Drives the app shell choice:
 * a desktop left nav rail at/above WIDE_BREAKPOINT, the floating tab bar below.
 */

import { useWindowDimensions } from 'react-native';

import { WIDE_BREAKPOINT } from '@/design/tokens';

export interface Responsive {
  width: number;
  isWide: boolean;
}

export function useResponsive(): Responsive {
  const { width } = useWindowDimensions();
  return { width, isWide: width >= WIDE_BREAKPOINT };
}
