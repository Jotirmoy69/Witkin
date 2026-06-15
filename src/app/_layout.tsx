/**
 * Root layout — the app shell.
 *
 *  · Loads Inter (400/500/600) + EB Garamond (display) and holds the native
 *    splash screen until fonts are ready, so no FOUT.
 *  · Wraps everything in GestureHandlerRootView + SafeAreaProvider.
 *  · Declares the navigation Stack: the (tabs) group, plus the Now Playing
 *    modal presented over the top.
 */

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'react-native';

import '@/global.css';
import { colors, spacing } from '@/design/tokens';
import { BottomTabBar } from '@/components/layout/BottomTabBar';
import { NavRail } from '@/components/layout/NavRail';
import { MiniPlayer } from '@/components/player/MiniPlayer';
import { PlayerHost } from '@/components/player/PlayerHost';
import { useAutoplay } from '@/hooks/useAutoplay';
import { useResponsive } from '@/hooks/useResponsive';

void SplashScreen.preventAutoHideAsync();

function AppShell() {
  const { isWide } = useResponsive();
  const insets = useSafeAreaInsets();
  useAutoplay();

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="queue"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
            gestureEnabled: true,
            contentStyle: { backgroundColor: colors.canvasDeep },
          }}
        />
        <Stack.Screen
          name="now-playing"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
            gestureEnabled: true,
            contentStyle: { backgroundColor: colors.canvasDeep },
          }}
        />
      </Stack>

      {/* Floating UI layer - Globally Absolute */}
      {isWide ? (
        <>
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0 }} pointerEvents="box-none">
            <NavRail />
          </View>
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }} pointerEvents="box-none">
            <MiniPlayer wide />
          </View>
        </>
      ) : (
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.sm }} pointerEvents="box-none">
          <MiniPlayer />
          <View style={{ height: spacing.xs }} pointerEvents="none" />
          <BottomTabBar />
        </View>
      )}

      <PlayerHost />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <AppShell />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
