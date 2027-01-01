/**
 * SectionHeader — a row title with an optional "action" affordance, used above
 * every shelf and list section (shadcn-music "Listen Now" / "Made For You").
 */

import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeader({ title, subtitle, actionLabel, onAction }: SectionHeaderProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        marginBottom: 14,
        gap: 12,
      }}>
      <View style={{ flex: 1 }}>
        <Text variant="displaySm">{title}</Text>
        {subtitle ? (
          <Text variant="bodySm" color="body" style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <Text variant="captionUpper" color="body">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default SectionHeader;
