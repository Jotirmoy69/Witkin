/**
 * CreatePlaylistDialog — name a new playlist, create it, and jump to it.
 */

import { router } from 'expo-router';
import { useState } from 'react';

import { SquircleInput } from '@/components/ui/Squircle';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useLibraryStore } from '@/store/libraryStore';

export interface CreatePlaylistDialogProps {
  visible: boolean;
  onClose: () => void;
}

export function CreatePlaylistDialog({ visible, onClose }: CreatePlaylistDialogProps) {
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const [name, setName] = useState('');

  const handleCreate = () => {
    const pl = createPlaylist(name.trim() || 'New Playlist');
    setName('');
    onClose();
    router.navigate({ pathname: '/playlist/[id]', params: { id: pl.id } });
  };

  return (
    <Dialog hasInput visible={visible} onClose={onClose} title="New playlist">
      <SquircleInput
        value={name}
        onChangeText={setName}
        placeholder="Playlist name"
        placeholderTextColor={colors.muted}
        autoFocus
        onSubmitEditing={handleCreate}
        style={{
          color: colors.ink,
          backgroundColor: colors.canvas,
          borderRadius: rounded.md,
          borderWidth: 1,
          borderColor: colors.hairline,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.sm,
          fontFamily: fonts.interRegular,
          fontSize: 15, letterSpacing: -0.23,
        }}
      />
      <Button label="Create" variant="secondary" onPress={handleCreate} fullWidth />
    </Dialog>
  );
}

export default CreatePlaylistDialog;
