/**
 * BottomTabBar — the mobile navigation bar (Figma "Home Page" footer). A solid
 * charcoal bar with rounded top corners holding, left-to-right:
 *   home · search · [ now-playing timer ] · library · user
 *
 * The centre slot shows the current track's "position - duration" (e.g. 2:21 -
 * 5:30), or 00:00 - 00:00 when nothing is playing. Search carries a subtle dark
 * circle behind it, matching the Figma accent.
 */

import { router, usePathname } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { House, Library as LibraryIcon, Search as SearchIcon, User } from 'lucide-react-native';

import { activeHref } from '@/components/layout/navItems';
import { Text } from '@/components/ui/Text';
import { formatDuration } from '@/api/youtube';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';

type Side = { href: '/' | '/search' | '/library' | '/studio'; label: string; icon: typeof House; emphasised?: boolean };

const LEFT: Side[] = [
  { href: '/', label: 'Home', icon: House },
  { href: '/search', label: 'Search', icon: SearchIcon, emphasised: true },
];
const RIGHT: Side[] = [
  { href: '/library', label: 'Your Library', icon: LibraryIcon },
  { href: '/studio', label: 'Profile', icon: User },
];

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
    const Icon = item.icon;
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
          width: 40,
          height: 40,
          borderRadius: rounded.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: item.emphasised ? colors.surfaceDarkElevated : 'transparent',
        }}>
          <Icon
            size={24}
            color={isActive ? colors.onDark : colors.body}
            strokeWidth={isActive ? 2.4 : 2}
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
