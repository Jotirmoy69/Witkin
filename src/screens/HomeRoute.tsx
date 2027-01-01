/** Home: the desktop layout's on Windows and tablets, and the phone's otherwise. */

import { useDesktopLayout } from '@/hooks/useResponsive';
import { DesktopHomeScreen } from '@/screens/DesktopHomeScreen';
import { HomeScreen } from '@/screens/HomeScreen';

export default function HomeRoute() {
  return useDesktopLayout() ? <DesktopHomeScreen /> : <HomeScreen />;
}
