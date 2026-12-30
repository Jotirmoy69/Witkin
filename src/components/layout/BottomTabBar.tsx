/**
 * BottomTabBar — the mobile navigation bar (Figma "Home Page" footer). A solid
 * charcoal bar with rounded top corners holding, left-to-right:
 *   home · search · [ now-playing timer ] · library · queue
 *
 * The centre slot shows the current track's "position - duration" (e.g. 2:21 -
 * 5:30), or 00:00 - 00:00 when nothing is playing. Search carries a subtle dark
 * circle behind it, matching the Figma accent.
 */

import { router, usePathname } from 'expo-router';
import { ListMusic } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { activeHref } from '@/components/layout/navItems';
import { Text } from '@/components/ui/Text';
import { formatDuration } from '@/api/youtube';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';
import SvgHome from '@/assets/home.svg';
import SvgSearch from '@/assets/search.svg';
import SvgLibrary from '@/assets/library.svg';

type Side = { href: '/' | '/search' | '/library' | '/queue'; label: string; Icon: React.ComponentType<{ color?: string; width?: number; height?: number }> };

const LEFT: Side[] = [
  { href: '/', label: 'Home', Icon: SvgHome },
  { href: '/search', label: 'Search', Icon: SvgSearch },
];
const RIGHT: Side[] = [
  { href: '/library', label: 'Your Library', Icon: SvgLibrary },
  { href: '/queue', label: 'Queue', Icon: ({ color }) => <ListMusic color={color} size={24} /> },
];

const TAB_INDICATOR = 40;

export function BottomTabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const active = activeHref(pathname);

  const song = usePlayerStore((s) => s.currentSong());
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const fallbackDuration = song?.durationSeconds ?? 0;

  const timer = song
    ? `${formatDuration(position)} - ${formatDuration(duration > 0 ? duration : fallbackDuration)}`
    : '00:00 - 00:00';

  const renderTab = (item: Side) => {
    const isActive = active === item.href;
    const Icon = item.Icon;
    return (
      <Pressable
        key={item.href}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={item.label}
        onPress={() => router.navigate(item.href)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: sizes.tapTarget }}>
        <View
          style={{
            width: TAB_INDICATOR,
            height: TAB_INDICATOR,
            borderRadius: TAB_INDICATOR / 2,
            // iOS defaults to `continuous` (squircle); force a true circle.
            borderCurve: 'circular',
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: isActive ? colors.surfaceDarkElevated : 'transparent',
          }}>
          <Icon
            color={colors.body}
            width={24}
            height={24}
          />
        </View>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.canvasDeep,
        borderTopLeftRadius: rounded.bottomBar,
        borderTopRightRadius: rounded.bottomBar,
        paddingTop: spacing.sm,
        paddingHorizontal: spacing.sm,
        paddingBottom: Math.max(insets.bottom, spacing.xs),
        ...shadows.float,
      }}>
      {LEFT.map(renderTab)}

      {/* Centre — now-playing timer */}
      <View style={{ flex: 1.35, alignItems: 'center', justifyContent: 'center', minWidth: 0 }}>
        <Text
          variant="bodySm"
          color="onDark"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{ fontVariant: ['tabular-nums'], textAlign: 'center', flexShrink: 1 }}>
          {timer}
        </Text>
      </View>

      {RIGHT.map(renderTab)}
    </View>
  );
}

export default BottomTabBar;
