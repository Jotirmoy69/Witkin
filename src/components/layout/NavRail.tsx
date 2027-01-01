/**
 * NavRail — the desktop/tablet left navigation sidebar (shadcn-music aesthetic):
 * brand, primary nav (Home/Search/Library/Studio), and the user's playlists.
 * Navigation is via expo-router so it drives the same routes as the tab bar.
 */

import { router, usePathname } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { ListMusic, Plus } from 'lucide-react-native';

import { NAV_ITEMS, activeHref } from '@/components/layout/navItems';
import { Text } from '@/components/ui/Text';
import { colors, rounded, sizes, spacing } from '@/design/tokens';
import { useLibraryStore } from '@/store/libraryStore';
import { goToTab } from '@/lib/goToTab';

export function NavRail() {
  const pathname = usePathname();
  const active = activeHref(pathname);
  const playlists = useLibraryStore((s) => s.playlists);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);

  return (
    <View
      style={{
        flex: 1,
        width: sizes.navRailWidth,
        backgroundColor: colors.canvas,
        borderRightWidth: 1,
        borderRightColor: colors.hairline,
        paddingTop: spacing.lg,
      }}>
      <View style={{ paddingHorizontal: spacing.md, marginBottom: spacing.lg }}>
        <Text variant="displaySm">Witkins</Text>
      </View>

      <View style={{ paddingHorizontal: spacing.sm, gap: 2 }}>
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.href;
          const Icon = item.icon;
          return (
            <Pressable
              key={item.href}
              accessibilityRole="link"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => goToTab(item.href)}
              style={(s) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 11,
                borderRadius: rounded.md,
                backgroundColor: isActive ? colors.surfaceCard : s.pressed ? colors.hairlineSoft : 'transparent',
              })}>
              <Icon size={22} color={isActive ? colors.ink : colors.body} />
              <Text variant="titleSm" color={isActive ? 'ink' : 'body'}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ height: 1, backgroundColor: colors.hairline, marginVertical: spacing.base, marginHorizontal: spacing.md }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, marginBottom: spacing.xs }}>
        <Text variant="captionUpper" color="muted">
          Playlists
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create playlist"
          hitSlop={8}
          onPress={() => {
            const pl = createPlaylist('New Playlist');
            if (pl) router.navigate({ pathname: '/playlist/[id]', params: { id: pl.id } });
          }}>
          <Plus size={18} color={colors.body} />
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.lg }}>
        {playlists.length === 0 ? (
          <Text variant="bodySm" color="muted" style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
            Playlists you create appear here.
          </Text>
        ) : (
          playlists.map((pl) => (
            <Pressable
              key={pl.id}
              accessibilityRole="link"
              accessibilityLabel={pl.name}
              onPress={() => router.navigate({ pathname: '/playlist/[id]', params: { id: pl.id } })}
              style={(s) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 9,
                borderRadius: rounded.sm,
                backgroundColor: s.pressed ? colors.hairlineSoft : 'transparent',
              })}>
              <ListMusic size={18} color={colors.muted} />
              <Text variant="bodySm" color="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {pl.name}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

export default NavRail;
