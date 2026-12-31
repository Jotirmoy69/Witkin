/** CodeInput — six boxes for a jam code, typed into one hidden field. */

import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, rounded } from '@/design/tokens';

const LENGTH = 6;

export function CodeInput({ value, onChange, onComplete }: { value: string; onChange: (code: string) => void; onComplete: (code: string) => void }) {
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="none"
      onPress={() => {
        // Blur first: Android won't reopen the keyboard for a field that still has focus.
        input.current?.blur();
        input.current?.focus();
      }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {Array.from({ length: LENGTH }, (_, i) => {
          const next = focused && i === Math.min(value.length, LENGTH - 1);
          return (
            <Squircle
              key={i}
              style={{
                flex: 1,
                height: 54,
                borderRadius: rounded.md,
                backgroundColor: colors.canvas,
                borderWidth: next ? 1.5 : 1,
                borderColor: next ? colors.ink : colors.hairline,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text variant="displaySm">{value[i] ?? ''}</Text>
            </Squircle>
          );
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(text) => {
          const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LENGTH);
          onChange(code);
          if (code.length === LENGTH && code !== value) onComplete(code);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="Jam code"
        autoCapitalize="characters"
        autoCorrect={false}
        caretHidden
        style={[StyleSheet.absoluteFill, { opacity: 0 }]}
      />
    </Pressable>
  );
}
