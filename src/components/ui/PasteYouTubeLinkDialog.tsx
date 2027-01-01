/**
 * PasteYouTubeLinkDialog — opened from the Home vinyl card's ⋮. Paste any YouTube
 * link (or a bare video id) and play it as audio. Title/artist/duration are
 * resolved via oEmbed + videos.list (no API key needed for the title), then the
 * track is handed to the player like any other Song.
 */

import { useState } from 'react';
import { Play } from 'lucide-react-native';

import { SquircleInput } from '@/components/ui/Squircle';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Text } from '@/components/ui/Text';
import { songFromYouTubeUrl } from '@/api/youtube';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { busy as waiting } from '@/store/busyStore';
import { usePlayerStore } from '@/store/playerStore';
import { toast } from '@/store/toastStore';

export interface PasteYouTubeLinkDialogProps {
  visible: boolean;
  onClose: () => void;
}

export function PasteYouTubeLinkDialog({ visible, onClose }: PasteYouTubeLinkDialogProps) {
  const playSong = usePlayerStore((s) => s.playSong);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setUrl('');
    setError(null);
    setBusy(false);
    onClose();
  };

  const submit = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    waiting.set('link', 'Loading');
    // A slow link is left to the island.
    let tucked = false;
    const tuck = setTimeout(() => {
      tucked = true;
      close();
    }, 2000);
    try {
      const song = await songFromYouTubeUrl(url);
      if (!song) {
        setError("That doesn't look like a YouTube link.");
        setBusy(false);
        return;
      }
      playSong(song, [song]);
      close();
    } catch {
      if (tucked) toast.error('Could not load that link. Try again.');
      setError(tucked ? null : 'Could not load that link. Try again.');
      setBusy(false);
    } finally {
      clearTimeout(tuck);
      waiting.done('link');
    }
  };

  return (
    <Dialog visible={visible} onClose={close} title="Play from YouTube">
      <Text variant="bodySm" color="body">
        Paste a YouTube link and it plays as audio.
      </Text>

      <SquircleInput
        value={url}
        onChangeText={(t) => {
          setUrl(t);
          if (error) setError(null);
        }}
        placeholder="https://youtube.com/watch?v=…"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={submit}
        style={{
          backgroundColor: colors.canvas,
          borderRadius: rounded.md,
          borderWidth: 0.5,
          borderColor: colors.hairlineStrong,
          paddingHorizontal: spacing.base,
          paddingVertical: spacing.sm,
          color: colors.ink,
          fontFamily: fonts.interRegular,
          fontSize: 15, letterSpacing: -0.23,
        }}
      />

      {error ? (
        <Text variant="caption" color="semanticError">
          {error}
        </Text>
      ) : null}

      <Button
        fullWidth
        label="Play"
        icon={<Play size={18} color={colors.surfaceDark} fill={colors.surfaceDark} />}
        loading={busy}
        disabled={url.trim().length === 0}
        onPress={submit}
      />
    </Dialog>
  );
}

export default PasteYouTubeLinkDialog;
