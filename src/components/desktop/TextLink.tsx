/** A line of text that goes somewhere: it darkens and underlines under the pointer. */

import { Pressable } from 'react-native';

import { AT_ONCE, useHover } from '@/components/desktop/useHover';
import { Text, type TextProps } from '@/components/ui/Text';

export function TextLink({ label, onPress, color = 'body', style, ...text }: TextProps & { label: string; onPress: () => void }) {
  const { over, handlers } = useHover();
  return (
    <Pressable {...handlers} {...AT_ONCE} accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ alignSelf: 'flex-start', maxWidth: '100%', opacity: pressed ? 0.6 : 1 })}>
      <Text {...text} color={over ? 'ink' : color} numberOfLines={1} style={[style, over && { textDecorationLine: 'underline' }]} />
    </Pressable>
  );
}
