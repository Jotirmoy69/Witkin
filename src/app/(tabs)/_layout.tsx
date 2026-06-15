/**
 * (tabs)/_layout — the responsive app shell.
 *
 *  · Wide screens (web/tablet): a desktop layout — left NavRail, content, and a
 *    full-width MiniPlayer bar at the bottom (shadcn-music / Spotify desktop).
 *  · Narrow screens (phones): a floating glass BottomTabBar with the MiniPlayer
 *    pill above it.
 *
 * expo-router <Tabs> handles route state; its default bar is hidden and our own
 * chrome navigates via router. PlayerHost (the single hidden YouTube player) and
 * useAutoplay (queue refill) are mounted once here for the app's whole lifetime.
 */

import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { colors } from '@/design/tokens';

export default function TabsLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Tabs
        tabBar={() => null}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvas } }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="search" />
        <Tabs.Screen name="library" />
        <Tabs.Screen name="studio" />
      </Tabs>
    </View>
  );
}
