/**
 * Screen — shared page scaffold. Handles the top safe-area, optional scrolling,
 * max-width centring on wide screens, and bottom padding so content clears the
 * MiniPlayer + tab bar. Screens are written ONCE and render on every platform.
 */

import { Platform, ScrollView, StatusBar, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopFade } from '@/components/ui/TopFade';
import { colors, sizes, spacing } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { useResponsive } from '@/hooks/useResponsive';

const androidStatusBarPad = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0;

export interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  /** horizontal page padding (shelves opt out to bleed to the edge). */
  padded?: boolean;
  scrollProps?: ScrollViewProps;
}

export function Screen({ children, scroll = true, padded = true, scrollProps }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { isWide } = useResponsive();

  const bottomPad = (isDesktop ? spacing.xl : isWide ? 96 : 150) + (isWide ? 0 : insets.bottom);
  const topPad = Math.max(insets.top, androidStatusBarPad) + spacing.sm;
  const maxWidth = isWide ? sizes.webMaxContent : undefined;

  const inner = (
    <View style={{ width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: padded ? spacing.base : 0, flex: scroll ? undefined : 1 }}>
      {children}
    </View>
  );

  if (!scroll) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: topPad }}>{inner}</View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: topPad, paddingBottom: bottomPad }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        {...scrollProps}>
        {inner}
      </ScrollView>
      <TopFade />
    </View>
  );
}

export default Screen;
