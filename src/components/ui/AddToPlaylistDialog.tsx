import { Dialog } from '@/components/ui/Dialog';
import { AddToPlaylistPanel } from '@/components/ui/AddToPlaylistPanel';
import type { Song } from '@/types';

export interface AddToPlaylistDialogProps {
  visible: boolean;
  song: Song | null;
  onClose: () => void;
}

/** Standalone dialog wrapper — prefer AddToPlaylistPanel inside a Sheet when possible. */
export function AddToPlaylistDialog({ visible, song, onClose }: AddToPlaylistDialogProps) {
  if (!song) return null;

  return (
    <Dialog visible={visible} onClose={onClose} title="Add to playlist">
      <AddToPlaylistPanel song={song} onBack={onClose} onDone={onClose} />
    </Dialog>
  );
}

export default AddToPlaylistDialog;
                                                                                                                        