/** The room a page leaves at its top for the status bar: none in the desktop layout, whose top bar sits there. */

import { Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDesktopLayout } from '@/hooks/useResponsive';

export function useStatusBarRoom(): number {
  const { top } = useSafeAreaInsets();
  const roomy = useDesktopLayout();
  if (roomy || Platform.OS !== 'android') return top;
  return Math.max(top, StatusBar.currentHeight ?? 0);
}
