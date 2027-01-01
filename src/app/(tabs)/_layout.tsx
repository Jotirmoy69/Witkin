/**
 * (tabs)/_layout — route group for the four primary tabs.
 *
 * The visible chrome (nav rail / bottom tab bar), the MiniPlayer, the hidden
 * PlayerHost and the Autoplay driver all live in the ROOT layout's <AppChrome />
 * now, so they persist across every route — not just the tabs. This layout's only
 * job is to declare the tab routes; its own tab bar is hidden, and navigation is
 * driven by AppChrome via expo-router.
 */

import { Tabs } from 'expo-router';

import { Redraw } from '@/components/layout/Redraw';
import { colors } from '@/design/tokens';
import { useStudioStore } from '@/store/studioStore';

export default function TabsLayout() {
  'use no memo';
  useStudioStore((s) => s.settings.darkMode);
  return (
    <Tabs
      tabBar={() => null}
      screenLayout={({ navigation, children }) => <Redraw navigation={navigation}>{children}</Redraw>}
      screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: colors.canvas } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="library" />
      <Tabs.Screen name="studio" />
    </Tabs>
  );
}
