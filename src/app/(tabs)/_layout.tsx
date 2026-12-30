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

import { colors } from '@/design/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => null}
      screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: colors.canvas } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="library" />
      <Tabs.Screen name="studio" />
    </Tabs>
  );
}
