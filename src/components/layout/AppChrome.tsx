/**
 * AppChrome — the global player + navigation overlay.
 *
 * Mounted ONCE in the root layout so the MiniPlayer, the navigation (NavRail on
 * wide screens, BottomTabBar on phones) and the hidden YouTube PlayerHost float
 * above EVERY route — Home, Search, and the album / artist / playlist detail
 * screens alike. Previously these lived inside the (tabs) group, so they vanished
 * the moment you opened a detail page or a modal.
 *
 * The full-screen modals (Now Playing, Queue) hide the *visible* chrome, but the
 * PlayerHost stays mounted at all times so audio never stops. The overlay uses
 * `pointerEvents="box-none"` so taps fall through to the screen underneath
 * everywhere except on the actual chrome.
 */

import { usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DesktopChrome } from '@/components/desktop/DesktopChrome';
import { BottomTabBar } from '@/components/layout/BottomTabBar';
import { NavRail } from '@/components/layout/NavRail';
import { Redraw } from '@/components/layout/Redraw';
import { MiniPlayer } from '@/components/player/MiniPlayer';
import { PlayerHost } from '@/components/player/PlayerHost';
import { IslandHost } from '@/components/ui/IslandHost';
import { RestoreDownloadsPrompt } from '@/components/ui/RestoreDownloadsPrompt';
import { sizes, spacing } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { useAutoplay } from '@/hooks/useAutoplay';
import { useOpeningTip } from '@/hooks/useOpeningTip';
import { useDesktopLayout, useResponsive } from '@/hooks/useResponsive';
import { useShareDownloads } from '@/hooks/useShareDownloads';
import { useUpdateCheck } from '@/hooks/useUpdateCheck';
import { accountsAvailable } from '@/lib/supabase';
import { useAccountStore } from '@/store/accountStore';

/** Routes presented as full-screen modals — they hide the visible chrome. */
const MODAL_ROUTES = ['/now-playing', '/queue'];

export function AppChrome() {
  const { isWide } = useResponsive();
  const roomy = useDesktopLayout();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  // Queue refill (Autoplay) runs for the whole session, regardless of route.
  useAutoplay();
  useShareDownloads();
  useUpdateCheck();
  // Not behind the welcome page, which covers all of this until someone signs in.
  const welcomed = useAccountStore((s) => s.email !== null || s.skipped);
  useOpeningTip(isDesktop || !accountsAvailable || welcomed);

  const onModal = MODAL_ROUTES.includes(pathname);

  return (
    <View style={styles.overlay}>
      {/* Audio player — always mounted so playback survives navigation. */}
      <PlayerHost />
      {roomy ? (
        <Redraw>
          <DesktopChrome />
        </Redraw>
      ) : null}
      <View style={styles.island}>
        <Redraw>
          <IslandHost />
        </Redraw>
      </View>
      <RestoreDownloadsPrompt />

      {roomy ? null : isWide ? (
        <>
          {/* Left navigation rail, full height, always visible on wide screens. */}
          <View style={[styles.rail, { paddingTop: insets.top }]}>
            <Redraw>
              <NavRail />
            </Redraw>
          </View>
          {/* Full-width player bar to the right of the rail. */}
          {!onModal ? (
            <View style={[styles.wideBar, { bottom: insets.bottom }]}>
              <Redraw>
                <MiniPlayer wide />
              </Redraw>
            </View>
          ) : null}
        </>
      ) : !onModal ? (
        <View style={styles.mobileBar}>
          <Redraw>
            <MiniPlayer />
            <View style={{ height: spacing.xs }} />
            <BottomTabBar />
          </Redraw>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'box-none',
  },
  island: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    pointerEvents: 'box-none',
  },
  rail: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: sizes.navRailWidth,
  },
  wideBar: {
    position: 'absolute',
    left: sizes.navRailWidth,
    right: 0,
    // bottom is set inline via insets.bottom
    pointerEvents: 'box-none',
  },
  mobileBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    // Flush with the screen edge: the tab bar pads itself clear of the system area.
    bottom: 0,
    pointerEvents: 'box-none',
  },
});

export default AppChrome;