/** A line of text that goes somewhere: it darkens and underlines under the pointer. */

import { Pressable } from 'react-native';

import { useHover } from '@/components/desktop/useHover';
import { Text, type TextProps } from '@/components/ui/Text';

export function TextLink({ label, onPress, color = 'body', style, ...text }: TextProps & { label: string; onPress: () => void }) {
  const { over, handlers } = useHover();
  return (
    <Pressable {...handlers} accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
      <Text {...text} color={over ? 'ink' : color} numberOfLines={1} style={[style, over && { textDecorationLine: 'underline' }]} />
    </Pressable>
  );
}
