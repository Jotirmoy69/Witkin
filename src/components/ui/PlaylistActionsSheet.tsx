import { FolderOpen, MoreVertical, Pencil, Play, Trash2 } from 'lucide-react-native';
import { Pressable, View, type PressableStateCallbackType } from 'react-native';

import { Squircle } from '@/components/ui/Squircle';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import type { Playlist } from '@/types';

export interface PlaylistActionsSheetProps {
  playlist: Playlist;
  visible: boolean;
  onClose: () => void;
  onOpen: () => void;
  onPlay: () => void;
  onRename: () => void;
  onDelete: () => void;
}

export function PlaylistActionsSheet({
  playlist,
  visible,
  onClose,
  onOpen,
  onPlay,
  onRename,
  onDelete,
}: PlaylistActionsSheetProps) {
  const run = (action: () => void) => {
    onClose();
    action();
  };

  return (
    <Sheet visible={visible} onClose={onClose} tone="dark">
      <View style={{ paddingHorizontal: spacing.base, paddingBottom: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Squircle style={{ width: 40, height: 40, borderRadius: rounded.md, backgroundColor: colors.surfaceDarkElevated, alignItems: 'center', justifyContent: 'center' }}>
            <MoreVertical size={20} color={colors.onDark} />
          </Squircle>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="titleMd" color="onDark" numberOfLines={1}>{playlist.name}</Text>
            <Text variant="caption" color="onDarkSoft">
              {playlist.songs.length} {playlist.songs.length === 1 ? 'song' : 'songs'}
            </Text>
          </View>
        </View>
      </View>

      <ActionRow label="Open playlist" icon={<FolderOpen size={20} color={colors.onDark} />} onPress={() => run(onOpen)} />
      <ActionRow label="Play playlist" icon={<Play size={20} color={colors.onDark} fill={colors.onDark} />} onPress={() => run(onPlay)} />
      <ActionRow label="Rename playlist" icon={<Pencil size={20} color={colors.onDark} />} onPress={() => run(onRename)} />
      <ActionRow label="Delete playlist" destructive icon={<Trash2 size={20} color={colors.semanticError} />} onPress={() => run(onDelete)} />
    </Sheet>
  );
}

function ActionRow({ label, icon, onPress, destructive = false }: { label: string; icon: React.ReactNode; onPress: () => void; destructive?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={(state: PressableStateCallbackType & { hovered?: boolean }) => ({
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        backgroundColor: state.pressed || state.hovered ? colors.surfaceDarkElevated : 'transparent',
        opacity: state.pressed ? 0.82 : 1,
      })}>
      {icon}
      <Text variant="titleSm" color={destructive ? 'semanticError' : 'onDark'}>{label}</Text>
    </Pressable>
  );
}

export default PlaylistActionsSheet;