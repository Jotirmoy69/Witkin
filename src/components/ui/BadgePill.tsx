/**
 * BadgePill — small status/label pill (e.g. "Verified", "Discovery", "NEW").
 */

import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, rounded, type ColorToken, themed } from '@/design/tokens';

export interface BadgePillProps {
  label: string;
  tone?: 'accent' | 'neutral' | 'success';
  icon?: React.ReactNode;
}

const TONE = themed((): Record<NonNullable<BadgePillProps['tone']>, { bg: string; fg: ColorToken }> => ({
  accent: { bg: colors.accentFaint, fg: 'ink' },
  neutral: { bg: colors.surfaceStrong, fg: 'bodyStrong' },
  success: { bg: 'rgba(34,197,94,0.14)', fg: 'ink' },
}));

export function BadgePill({ label, tone = 'neutral', icon }: BadgePillProps) {
  const t = TONE[tone];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: rounded.pill,
        backgroundColor: t.bg,
      }}>
      {icon}
      <Text variant="captionUpper" color={t.fg}>
        {label}
      </Text>
    </View>
  );
}

export default BadgePill;
