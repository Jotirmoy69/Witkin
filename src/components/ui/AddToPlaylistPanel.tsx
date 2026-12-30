import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Check, ChevronLeft, Plus } from 'lucide-react-native';

import { SquircleInput } from '@/components/ui/Squircle';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useLibraryStore } from '@/store/libraryStore';
import type { Song } from '@/types';

export interface AddToPlaylistPanelProps {
  song: Song;
  onBack: () => void;
  onDone: () => void;
}

export function AddToPlaylistPanel({ song, onBack, onDone }: AddToPlaylistPanelProps) {
  const playlists = useLibraryStore((s) => s.playlists);
  const addToPlaylist = useLibraryStore((s) => s.addToPlaylist);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const handleCreate = () => {
    const pl = createPlaylist(name.trim() || 'New Playlist');
    addToPlaylist(pl.id, song);
    setName('');
    setCreating(false);
    onDone();
  };

  return (
    <View style={{ gap: spacing.base }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.base }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={onBack}>
          <ChevronLeft size={24} color={colors.onDark} />
        </Pressable>
        <Text variant="titleMd" color="onDark" style={{ flex: 1 }}>
          Add to playlist
        </Text>
      </View>

      <Text variant="bodySm" color="body" numberOfLines={1} style={{ paddingHorizontal: spacing.base }}>
        {song.title}
      </Text>

      <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ paddingHorizontal: spacing.base }}>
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
                  onDone();
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: spacing.sm,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text variant="titleSm" color="onDark" numberOfLines={1} style={{ flex: 1 }}>
                  {pl.name}
                </Text>

                {has ? <Check size={18} color={colors.accent} /> : <Plus size={18} color={colors.body} />}
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: spacing.base, gap: spacing.sm }}>
        {creating ? (
          <>
            <SquircleInput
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
            <Button label="Create & add" variant="secondary" onPress={handleCreate} fullWidth />
          </>
        ) : (
          <Button
            label="New playlist"
            variant="secondary"
            icon={<Plus size={16} color={colors.ink} />}
            onPress={() => setCreating(true)}
            fullWidth
          />
        )}
      </View>
    </View>
  );
}

export default AddToPlaylistPanel;
