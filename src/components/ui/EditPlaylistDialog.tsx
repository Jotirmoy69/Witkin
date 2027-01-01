import { useState } from 'react';

import { SquircleInput } from '@/components/ui/Squircle';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { colors, fonts, rounded, spacing } from '@/design/tokens';

export interface EditPlaylistDialogProps {
  visible: boolean;
  initialName: string;
  onClose: () => void;
  onSave: (name: string) => void;
}

export function EditPlaylistDialog({ visible, initialName, onClose, onSave }: EditPlaylistDialogProps) {
  const [name, setName] = useState(initialName);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    onClose();
  };

  return (
    <Dialog hasInput visible={visible} onClose={onClose} title="Rename playlist">
      <SquircleInput
        value={name}
        onChangeText={setName}
        accessibilityLabel="Playlist name"
        placeholder="Playlist name"
        placeholderTextColor={colors.muted}
        autoFocus
        onSubmitEditing={handleSave}
        style={{
          color: colors.ink,
          backgroundColor: colors.canvas,
          borderRadius: rounded.md,
          borderWidth: 1,
          borderColor: colors.hairlineStrong,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.sm,
          fontFamily: fonts.interRegular,
          fontSize: 15, letterSpacing: -0.23,
        }}
      />
      <Button label="Save name" onPress={handleSave} fullWidth disabled={!name.trim()} />
      <Button label="Cancel" variant="ghost" onPress={onClose} fullWidth />
    </Dialog>
  );
}

export default EditPlaylistDialog;