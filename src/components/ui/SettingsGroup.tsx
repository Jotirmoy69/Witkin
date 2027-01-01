/**
 * The inset grouped list of iOS settings: a small heading, one card of rows with
 * hairlines between them, and an optional note underneath.
 */

import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';

const TILE = 30;
const EDGE = 16;
const BETWEEN = 12;

export function Group({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={{ marginBottom: spacing.lg }}>
      {title ? (
        <Text variant="bodySm" color="muted" accessibilityRole="header" style={{ marginLeft: EDGE, marginBottom: 7 }}>
          {title}
        </Text>
      ) : null}
      <Squircle style={{ backgroundColor: colors.surfaceCard, borderRadius: 22 }}>
        {rows.map((row, i) => (
          <Fragment key={row.key}>
            {i > 0 ? <View style={{ height: 1, marginLeft: EDGE + TILE + BETWEEN, backgroundColor: colors.hairlineSoft }} /> : null}
            {row}
          </Fragment>
        ))}
      </Squircle>
      {footer ? (
        <Text variant="bodySm" color="muted" style={{ marginHorizontal: EDGE, marginTop: 7 }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

interface RowProps {
  icon: LucideIcon;
  label: string;
  /** Grey text at the trailing edge. */
  value?: string;
  /** A control at the trailing edge, such as a switch. */
  accessory?: ReactNode;
  /** A control on its own line under the label. */
  children?: ReactNode;
  onPress?: () => void;
}

export function Row({ icon: Icon, label, value, accessory, children, onPress }: RowProps) {
  const content = (
    <View style={{ paddingHorizontal: EDGE, paddingVertical: 11, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: BETWEEN, minHeight: TILE }}>
        {/* A plain View: this small a Squircle looks the same, and there is one in every row. */}
        <View
          style={{
            width: TILE,
            height: TILE,
            borderRadius: 9,
            borderCurve: 'continuous',
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon size={17} color={colors.onPrimary} strokeWidth={2} />
        </View>
        <Text variant="titleSm" numberOfLines={1} style={{ flex: 1 }}>
          {label}
        </Text>
        {value ? (
          <Text variant="bodySm" color="muted" numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        {accessory ?? (onPress ? <ChevronRight size={18} color={colors.mutedSoft} /> : null)}
      </View>
      {children}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
      {content}
    </Pressable>
  );
}
