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
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/global.css';
// Applies the saved equalizer from launch, before Studio is ever opened.
import '@/store/equalizerStore';
import { Redraw } from '@/components/layout/Redraw';
import { BusyWatch } from '@/components/layout/BusyWatch';
import { ThemeReveal } from '@/components/layout/ThemeReveal';
import { AppChrome } from '@/components/layout/AppChrome';
import { ContentPane } from '@/components/layout/ContentPane';
import { WelcomeGate } from '@/components/layout/WelcomeGate';
import { colors } from '@/design/tokens';
import { useDesktopLayout } from '@/hooks/useResponsive';
import { accountsAvailable } from '@/lib/supabase';
import { startLibrarySync, useAccountStore } from '@/store/accountStore';
import { startDevices } from '@/store/devicesStore';
import { useStudioStore } from '@/store/studioStore';

void SplashScreen.preventAutoHideAsync();

/**
 * Inner shell — lives below SafeAreaProvider so it can read the window size
 * (for the wide-screen rail inset) and safe-area insets.
 */
function AppShell() {
  // The compiler would keep the old canvas colour: it cannot see the palette change.
  'use no memo';
  useStudioStore((s) => s.settings.darkMode);
  const roomy = useDesktopLayout();
  // An iPad would show these over the whole window, bars included.
  const overPage = !(roomy && Platform.OS === 'ios');

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* Inset the routed content past the left nav rail on wide screens. */}
      <ContentPane>
        <Stack
          // The tabs redraw their own screens.
          screenLayout={({ route, navigation, children }) => (route.name === '(tabs)' ? children : <Redraw navigation={navigation}>{children}</Redraw>)}
          screenOptions={{
            headerShown: false,
            // Phones stay upright; a tablet turns with the hand.
            orientation: roomy ? 'default' : undefined,
            contentStyle: { backgroundColor: colors.canvas },
            // Detail pages push in from the right with a parallax, as on iOS.
            animation: Platform.OS === 'android' ? 'ios_from_right' : 'default',
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="queue"
            options={{
              presentation: overPage ? 'modal' : 'card',
              animation: 'slide_from_bottom',
              gestureEnabled: true,
              contentStyle: { backgroundColor: colors.canvas },
            }}
          />
          {/* Transparent, so dragging the player down reveals the page under it. */}
          <Stack.Screen
            name="now-playing"
            options={{
              presentation: overPage ? 'transparentModal' : 'card',
              animation: 'slide_from_bottom',
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
        </Stack>
      </ContentPane>

      {/* Global player + navigation overlay (floats above all routes). */}
      <AppChrome />
      <WelcomeGate />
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

  // Wait to know who is signed in, so the welcome page never flashes past someone who is.
  const [accountRead, setAccountRead] = useState(() => !accountsAvailable || useAccountStore.persist.hasHydrated());
  useEffect(() => {
    if (useAccountStore.persist.hasHydrated()) setAccountRead(true);
    return useAccountStore.persist.onFinishHydration(() => setAccountRead(true));
  }, []);
  // And for the saved theme, so a dark app never opens with a light flash.
  const themeRead = useSyncExternalStore(useStudioStore.persist.onFinishHydration, useStudioStore.persist.hasHydrated, useStudioStore.persist.hasHydrated);
  const darkMode = useStudioStore((s) => s.settings.darkMode);
  const ready = (fontsLoaded || !!fontError) && accountRead && themeRead;

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  useEffect(() => {
    void startLibrarySync();
    startDevices();
  }, []);

  if (!ready) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={darkMode ? 'light' : 'dark'} />
        <BusyWatch />
        <ThemeReveal>
          <AppShell />
        </ThemeReveal>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
