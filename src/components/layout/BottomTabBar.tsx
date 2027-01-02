/**
 * BottomTabBar — the mobile navigation bar (Figma "Home Page" footer). A solid
 * charcoal bar with rounded top corners holding, left-to-right:
 *   home · search · [ now-playing timer ] · library · queue
 *
 * The centre slot shows the current track's "position - duration" (e.g. 2:21 -
 * 5:30), or 00:00 - 00:00 when nothing is playing. Search carries a subtle dark
 * circle behind it, matching the Figma accent.
 */

import { usePathname } from 'expo-router';
import { ListMusic } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Squircle } from '@/components/ui/Squircle';
import { activeHref } from '@/components/layout/navItems';
import { PressableScale } from '@/components/ui/PressableScale';
import { RollingText } from '@/components/ui/RollingText';
import { formatDuration } from '@/api/youtube';
import { springs, timings } from '@/design/motion';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';
import SvgHome from '@/assets/home.svg';
import SvgSearch from '@/assets/search.svg';
import SvgLibrary from '@/assets/library.svg';
import { goToTab } from '@/lib/goToTab';

type Side = { href: '/' | '/search' | '/library' | '/queue'; label: string; Icon: React.ComponentType<{ color?: string; width?: number; height?: number }> };

const LEFT: Side[] = [
  { href: '/', label: 'Home', Icon: SvgHome },
  { href: '/search', label: 'Search', Icon: SvgSearch },
];
const RIGHT: Side[] = [
  { href: '/library', label: 'Your Library', Icon: SvgLibrary },
  { href: '/queue', label: 'Queue', Icon: ({ color }) => <ListMusic color={color} size={24} strokeWidth={1.5} /> },
];

const TAB_INDICATOR = 40;

/** The dark circle behind the current tab grows in as the old one fades. */
function TabCircle({ active }: { active: boolean }) {
  const shown = useSharedValue(active ? 1 : 0);
  const size = useSharedValue(1);

  useEffect(() => {
    if (active && shown.value === 0) size.value = 0.6;
    if (active) size.value = withSpring(1, springs.release);
    shown.value = withTiming(active ? 1 : 0, timings.fade);
  }, [active, shown, size]);

  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ scale: size.value }] }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: TAB_INDICATOR,
          height: TAB_INDICATOR,
          borderRadius: TAB_INDICATOR / 2,
          // iOS defaults to `continuous` (squircle); force a true circle.
          borderCurve: 'circular',
          backgroundColor: colors.surfaceDarkElevated,
        },
        style,
      ]}
    />
  );
}

/** On its own, and chosen as text, so a second passing redraws these words and not the bar. */
function Timer() {
  const time = usePlayerStore((s) => {
    const song = s.currentSong();
    if (!song) return '00:00 - 00:00';
    return `${formatDuration(s.position)} - ${formatDuration(s.duration > 0 ? s.duration : (song.durationSeconds ?? 0))}`;
  });
  return (
    // Times too long for the gap are cut off at the end, clear of the tabs.
    <View style={{ maxWidth: '100%', overflow: 'hidden' }}>
      <RollingText variant="bodySm" color="onDark">
        {time}
      </RollingText>
    </View>
  );
}

export function BottomTabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const active = activeHref(pathname);

  const renderTab = (item: Side) => {
    const isActive = active === item.href;
    const Icon = item.Icon;
    return (
      <PressableScale
        scale={0.82}
        dim={0.8}
        key={item.href}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={item.label}
        onPress={() => goToTab(item.href)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: sizes.tapTarget }}>
        <View
          style={{
            width: TAB_INDICATOR,
            height: TAB_INDICATOR,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <TabCircle active={isActive} />
          <Icon
            color={isActive ? colors.onDark : colors.onDarkSoft}
            width={24}
            height={24}
          />
        </View>
      </PressableScale>
    );
  };

  return (
    <Squircle
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.canvasDeep,
        borderTopLeftRadius: rounded.bottomBar,
        borderTopRightRadius: rounded.bottomBar,
        paddingTop: spacing.sm,
        paddingHorizontal: spacing.sm,
        // The bar reaches the screen edge, so it covers the system area itself and
        // keeps the icons above it (3 lower than a full double inset).
        paddingBottom: Math.max(insets.bottom * 2 - 3, spacing.xs),
        ...shadows.float,
      }}>
      {LEFT.map(renderTab)}

      {/* Centre — now-playing timer */}
      <View style={{ flex: 1.35, alignItems: 'center', justifyContent: 'center', minWidth: 0 }}>
        <Timer />
      </View>

      {RIGHT.map(renderTab)}
    </Squircle>
  );
}

export default BottomTabBar;
