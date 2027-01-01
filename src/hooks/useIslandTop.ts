/** Where the compact island goes round this phone's camera, or null when there is none to go round. */

import { requireOptionalNativeModule } from 'expo';
import * as Device from 'expo-device';
import { useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

import { useWindowInsets } from '@/hooks/useResponsive';
import { islandTop } from '@/lib/islandPlace';

// Missing on iOS, on web, and in an app built before this feature.
const cutout = requireOptionalNativeModule<{ getTop: () => number[] | null }>('DisplayCutout');

export function useIslandTop() {
  const { width, height } = useWindowDimensions();
  const { top: statusBar } = useWindowInsets();

  return useMemo(() => {
    // On its side the camera is no longer at the top.
    const found = height > width ? cutout?.getTop() : null;
    const camera = found ? { left: found[0], top: found[1], right: found[2], bottom: found[3] } : null;
    return islandTop({ os: Platform.OS, width, statusBar, camera, maker: Device.manufacturer });
  }, [width, height, statusBar]);
}
