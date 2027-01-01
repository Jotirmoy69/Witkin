/** Not a `.web` file among the routes: Expo Router would load that on phones too. */

import { isDesktop } from '@/desktop/bridge';
import { DesktopHomeScreen } from '@/screens/DesktopHomeScreen';
import { HomeScreen } from '@/screens/HomeScreen';

export default isDesktop ? DesktopHomeScreen : HomeScreen;
