/** TopBar — back and forward, Home, search, and your profile. The window is dragged by it. */

import { router, usePathname, type Href } from 'expo-router';
import { ChevronLeft, ChevronRight, House, Users } from 'lucide-react-native';
import { useState, useSyncExternalStore } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { AccountButton } from '@/components/desktop/AccountButton';
import { BarButton } from '@/components/desktop/BarButton';
import { SearchBox } from '@/components/desktop/SearchBox';
import { TipButton } from '@/components/desktop/TipButton';
import { ProfilePhoto } from '@/components/ui/ProfilePhoto';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { barIsland, desktopStyle, SHELL } from '@/desktop/shell';
import { goToTab } from '@/lib/goToTab';

const SEARCH_WIDTH = 520;
/** The app's name with the back and forward buttons. */
const LEFT_ROOM = 184;
const HELD = desktopStyle({ WebkitAppRegion: 'no-drag' });

interface PageHistory extends EventTarget {
  canGoBack: boolean;
  canGoForward: boolean;
}

/** The browser's own record of the pages visited; React Native's types do not have it. */
const pages = (window as unknown as { navigation?: PageHistory }).navigation;
const onPageChange = (changed: () => void) => {
  pages?.addEventListener('currententrychange', changed);
  return () => pages?.removeEventListener('currententrychange', changed);
};

export function TopBar() {
  const pathname = usePathname();
  const canGoBack = useSyncExternalStore(onPageChange, () => pages?.canGoBack ?? false);
  const canGoForward = useSyncExternalStore(onPageChange, () => pages?.canGoForward ?? false);
  const home = pathname === '/';

  // The buttons on the right, which grow while signed out.
  const [buttons, setButtons] = useState(0);

  // Centred, until the island is there: then it glides aside.
  const { width } = useWindowDimensions();
  const size = Math.min(width * 0.4, SEARCH_WIDTH);
  const search = useAnimatedStyle(() => {
    const edge = width / 2 - barIsland.half.get() - spacing.sm;
    const room = Math.min(size, edge - LEFT_ROOM);
    const aside = barIsland.shown.get();
    const rest = Math.min((width + size) / 2, width - buttons - spacing.sm);
    const full = Math.min(size, rest - LEFT_ROOM);
    const wide = full + (room - full) * aside;
    const end = rest + (edge - rest) * aside;
    return { width: wide, left: end - wide };
  });

  return (
    <View
      style={[
        { position: 'absolute', top: 0, left: 0, right: 0, height: SHELL.top, flexDirection: 'row', alignItems: 'center' },
        desktopStyle({ WebkitAppRegion: 'drag' }),
      ]}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <Text variant="titleMd" selectable={false} style={{ marginLeft: spacing.base }}>
          Witkins
        </Text>
        <View style={[{ flexDirection: 'row', marginLeft: spacing.xs }, HELD]}>
          <BarButton label="Back" tip="below" disabled={!canGoBack} onPress={() => window.history.back()}>
            <ChevronLeft size={21} color={colors.ink} />
          </BarButton>
          <BarButton label="Forward" tip="below" disabled={!canGoForward} onPress={() => window.history.forward()}>
            <ChevronRight size={21} color={colors.ink} />
          </BarButton>
        </View>
      </View>

      <Animated.View style={[{ position: 'absolute', zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, HELD, search]}>
        <View style={{ borderRadius: rounded.full, backgroundColor: colors.surfaceCard }}>
          <BarButton label="Home" tip="below" size={42} onPress={() => goToTab('/')}>
            <House size={20} color={home ? colors.ink : colors.body} fill={home ? colors.ink : 'transparent'} />
          </BarButton>
        </View>
        <SearchBox />
      </Animated.View>

      {/* No wider than its buttons: it inherits the bar's dragging, and reaching over the search box would take its clicks. */}
      <View onLayout={(e) => setButtons(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={[{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginRight: SHELL.windowButtons }, HELD]}>
          <AccountButton />
          <BarButton label="Jam: listen together" tip="below" nudge={{ id: 'jam', icon: Users }} onPress={() => router.navigate('/jam' as Href)}>
            <Users size={19} color={colors.body} />
          </BarButton>
          <TipButton />
          <BarButton label="Profile and settings" tip="below" size={36} onPress={() => router.navigate('/studio')}>
            <ProfilePhoto size={30} />
          </BarButton>
        </View>
      </View>
    </View>
  );
}
