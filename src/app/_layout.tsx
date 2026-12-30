/**
 * Root layout — the app shell.
 *
 *  · Loads SF Pro (Text and Display) and holds the native splash screen until fonts
 *    are ready, so no FOUT.
 *  · Wraps everything in GestureHandlerRootView + SafeAreaProvider.
 *  · Declares the navigation Stack: the (tabs) group, plus the Queue and Now
 *    Playing modals presented over the top.
 *  · Mounts <AppChrome /> ONCE as a global overlay so the player bar + navigation
 *    (and the hidden YouTube host) float above every route. On wide screens the
 *    Stack content is inset by the nav-rail width so nothing hides behind it.
 */

import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/global.css';
// Applies the saved equalizer from launch, before Studio is ever opened.
import '@/store/equalizerStore';
import { AppChrome } from '@/components/layout/AppChrome';
import { colors, sizes } from '@/design/tokens';
import { useResponsive } from '@/hooks/useResponsive';

void SplashScreen.preventAutoHideAsync();

/**
 * Inner shell — lives below SafeAreaProvider so it can read the window size
 * (for the wide-screen rail inset) and safe-area insets.
 */
function AppShell() {
  const { isWide } = useResponsive();

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* Inset the routed content past the left nav rail on wide screens. */}
      <View style={{ flex: 1, paddingLeft: isWide ? sizes.navRailWidth : 0 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.canvas },
            // Detail pages push in from the right with a parallax, as on iOS.
            animation: Platform.OS === 'android' ? 'ios_from_right' : 'default',
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="queue"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
              gestureEnabled: true,
              contentStyle: { backgroundColor: colors.canvas },
            }}
          />
          {/* Transparent, so dragging the player down reveals the page under it. */}
          <Stack.Screen
            name="now-playing"
            options={{
              presentation: 'transparentModal',
              animation: 'slide_from_bottom',
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
        </Stack>
      </View>

      {/* Global player + navigation overlay (floats above all routes). */}
      <AppChrome />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'SFProText-Regular': require('../../assets/fonts/SF-Pro-Text-Regular.otf'),
    'SFProText-Medium': require('../../assets/fonts/SF-Pro-Text-Medium.otf'),
    'SFProText-Semibold': require('../../assets/fonts/SF-Pro-Text-Semibold.otf'),
    'SFProDisplay-Semibold': require('../../assets/fonts/SF-Pro-Display-Semibold.otf'),
    'SFProDisplay-Bold': require('../../assets/fonts/SF-Pro-Display-Bold.otf'),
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
        <StatusBar style="dark" />
        <AppShell />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
