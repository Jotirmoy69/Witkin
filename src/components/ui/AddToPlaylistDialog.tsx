import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Check, Plus } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useLibraryStore } from '@/store/libraryStore';
import type { Song } from '@/types';

export interface AddToPlaylistDialogProps {
  visible: boolean;
  song: Song | null;
  onClose: () => void;
}

export function AddToPlaylistDialog({ visible, song, onClose }: AddToPlaylistDialogProps) {
  const playlists = useLibraryStore((s) => s.playlists);
  const addToPlaylist = useLibraryStore((s) => s.addToPlaylist);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  if (!song) return null;

  const handleCreate = () => {
    const pl = createPlaylist(name.trim() || 'New Playlist');
    addToPlaylist(pl.id, song);
    setName('');
    setCreating(false);
    onClose();
  };

  return (
    <Dialog visible={visible} onClose={onClose} title="Add to playlist">
      <Text variant="bodySm" color="body" numberOfLines={1}>
        {song.title}
      </Text>

      <ScrollView style={{ maxHeight: 280 }}>
        {playlists.length === 0 ? (
          <Text variant="bodySm" color="muted" style={{ paddingVertical: spacing.sm }}>
            No playlists yet. Create one below.
          </Text>
        ) : (
          playlists.map((pl) => {
            const has = pl.songs.some((s) => s.id === song.id);

            return (
              <Pressable
                key={pl.id}
                onPress={() => {
                  addToPlaylist(pl.id, song);
                  onClose();
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: spacing.sm,
                }}
              >
                <Text variant="titleSm" numberOfLines={1} style={{ flex: 1 }}>
                  {pl.name}
                </Text>

                {has ? (
                  <Check size={18} color={colors.accent} />
                ) : (
                  <Plus size={18} color={colors.body} />
                )}
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {creating ? (
        <View style={{ gap: spacing.sm }}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Playlist name"
            placeholderTextColor={colors.muted}
            autoFocus
            style={{
              color: colors.ink,
              backgroundColor: colors.canvas,
              borderRadius: rounded.md,
              borderWidth: 1,
              borderColor: colors.hairline,
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.sm,
              fontFamily: fonts.interRegular,
            }}
          />

          <Button
            label="Create & add" 
            variant="secondary"
            onPress={handleCreate}
            fullWidth
          />
        </View>
      ) : (
        <Button
          label="New playlist"
          variant="secondary"
          icon={<Plus size={16} color={colors.ink} />}
          onPress={() => setCreating(true)}
          fullWidth
        />
      )}
    </Dialog>
  );
}

export default AddToPlaylistDialog;