/** A tile width that fills the pane with whole tiles, whatever its size. */

import { spacing } from '@/design/tokens';
import { useResponsive } from '@/hooks/useResponsive';

const WISHED = 184;

export function useTileWidth() {
  const { width } = useResponsive();
  const room = width - spacing.sm * 2;
  return Math.floor(room / Math.max(2, Math.round(room / WISHED)));
}
