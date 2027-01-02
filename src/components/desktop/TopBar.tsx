/** TopBar — a tablet's: back, Home, search, and your profile. The Windows app's is in TopBar.web.tsx. */

import { router, usePathname, type Href } from 'expo-router';
import { ChevronLeft, House, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/desktop/AccountButton';
import { BarButton } from '@/components/desktop/BarButton';
import { FIELD_HEIGHT } from '@/components/desktop/SearchField';
import { SearchBox } from '@/components/desktop/SearchBox';
import { TipButton } from '@/components/desktop/TipButton';
import { ProfilePhoto } from '@/components/ui/ProfilePhoto';
import { colors, rounded, spacing } from '@/design/tokens';
import { SHELL } from '@/desktop/shell';
import { goToTab } from '@/lib/goToTab';

const SIZE = 42;

export function TopBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const home = pathname === '/';
  // The search box takes what the buttons on either side leave.
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(0);
  const row = { position: 'absolute', top: insets.top, height: SHELL.top, flexDirection: 'row', alignItems: 'center', gap: spacing.xs } as const;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View onLayout={(e) => setLeft(e.nativeEvent.layout.width)} style={[row, { left: SHELL.gap }]}>
        <BarButton label="Back" size={SIZE} disabled={home} onPress={() => (router.canGoBack() ? router.back() : goToTab('/'))}>
          <ChevronLeft size={23} color={colors.ink} />
        </BarButton>
        <View style={{ borderRadius: rounded.full, backgroundColor: colors.surfaceCard }}>
          <BarButton label="Home" size={SIZE} onPress={() => goToTab('/')}>
            <House size={20} color={home ? colors.ink : colors.body} fill={home ? colors.ink : 'transparent'} />
          </BarButton>
        </View>
      </View>
      <View onLayout={(e) => setRight(e.nativeEvent.layout.width)} style={[row, { right: SHELL.gap }]}>
        <AccountButton />
        <BarButton label="Jam: listen together" size={SIZE} nudge={{ id: 'jam', icon: Users }} onPress={() => router.navigate('/jam' as Href)}>
          <Users size={20} color={colors.body} />
        </BarButton>
        <TipButton size={SIZE} />
        <BarButton label="Profile and settings" size={SIZE} onPress={() => router.navigate('/studio')}>
          <ProfilePhoto size={32} />
        </BarButton>
      </View>
      {/* Last, so its list opens over everything. */}
      <SearchBox top={insets.top + (SHELL.top - FIELD_HEIGHT) / 2} left={SHELL.gap + left + spacing.xs} right={SHELL.gap + right + spacing.sm} />
    </View>
  );
}
