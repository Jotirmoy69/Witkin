/**
 * BottomTabBar — the mobile floating navigation bar. Mirrors NavRail's routes.
 */

import { router, usePathname } from 'expo-router';
import { Pressable, View } from 'react-native';

import { NAV_ITEMS, activeHref } from '@/components/layout/navItems';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';

export function BottomTabBar() {
  const pathname = usePathname();
  const active = activeHref(pathname);

  return (
    <View style={{ paddingHorizontal: spacing.base }}>
      <GlassSurface
        radius={rounded.xxl}
        tint="strong"
        style={{ flexDirection: 'row', paddingVertical: spacing.xs, paddingHorizontal: spacing.xs, ...shadows.float }}>
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.href;
          const Icon = item.icon;
          return (
            <Pressable
              key={item.href}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              onPress={() => router.navigate(item.href)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: sizes.tapTarget }}>
              {isActive ? (
                <View style={{ position: 'absolute', top: 2, width: 4, height: 4, borderRadius: rounded.full, backgroundColor: colors.accent }} />
              ) : null}
              <Icon size={20} color={isActive ? colors.accent : colors.mutedSoft} />
              <Text variant="caption" color={isActive ? 'ink' : 'mutedSoft'}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </GlassSurface>
    </View>
  );
}

export default BottomTabBar;
