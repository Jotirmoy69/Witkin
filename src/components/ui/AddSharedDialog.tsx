/** AddSharedDialog — paste a friend's playlist link or code. */

import { router, type Href } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { SquircleInput } from '@/components/ui/Squircle';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { findShareCode } from '@/lib/sharePlaylist';
import { toast } from '@/store/toastStore';

export function AddSharedDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [text, setText] = useState('');

  const open = () => {
    const code = findShareCode(text) ?? findShareCode(text.toUpperCase().trim());
    if (!code) return toast.error("That doesn't look like a playlist link or code.");
    setText('');
    onClose();
    router.navigate(`/shared/${code}` as Href);
  };

  return (
    <Dialog hasInput visible={visible} onClose={onClose} title="Add a shared playlist">
      <SquircleInput
        value={text}
        onChangeText={setText}
        placeholder="Paste the link or code"
        placeholderTextColor={colors.muted}
        autoCorrect={false}
        autoCapitalize="none"
        onSubmitEditing={open}
        style={{
          color: colors.ink,
          backgroundColor: colors.canvas,
          borderRadius: rounded.md,
          borderWidth: 1,
          borderColor: colors.hairline,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.sm,
          fontFamily: fonts.interRegular,
          fontSize: 15,
        }}
      />
      <Button label="Open" fullWidth onPress={open} />
    </Dialog>
  );
}
