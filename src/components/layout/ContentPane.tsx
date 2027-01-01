/** ContentPane — where the pages go: the whole screen, less the nav rail on tablets. */

import { View } from 'react-native';

import { sizes } from '@/design/tokens';
import { useResponsive } from '@/hooks/useResponsive';

export function ContentPane({ children }: { children: React.ReactNode }) {
  const { isWide } = useResponsive();
  return <View style={{ flex: 1, paddingLeft: isWide ? sizes.navRailWidth : 0 }}>{children}</View>;
}
