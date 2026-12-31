/**
 * ImportPlaylistDialog - paste a public Spotify or YouTube playlist link and
 * save it as a playlist in the Library. Closing it cancels the import.
 */

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, View } from 'react-native';

import { SquircleInput } from '@/components/ui/Squircle';
import { toSong } from '@/api/youtube';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { importPlaylist, SPOTIFY_LIMIT, type ImportKind } from '@/sources/playlistImport';
import { useLibraryStore } from '@/store/libraryStore';

const COPY = {
  spotify: {
    title: 'Import from Spotify',
    help: `Paste the link of a public playlist or album. Spotify shares up to ${SPOTIFY_LIMIT} songs.`,
    placeholder: 'https://open.spotify.com/playlist/…',
  },
  youtube: {
    title: 'Import from YouTube',
    help: 'Paste the link of a public or unlisted YouTube playlist.',
    placeholder: 'https://youtube.com/playlist?list=…',
  },
};

export interface ImportPlaylistDialogProps {
  /** Which site to import from; null keeps the dialog closed. */
  kind: ImportKind | null;
  onClose: () => void;
}

export function ImportPlaylistDialog({ kind, onClose }: ImportPlaylistDialogProps) {
  const addPlaylist = useLibraryStore((s) => s.addPlaylist);
  const [link, setLink] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ id: string; message: string } | null>(null);
  const running = useRef<AbortController | null>(null);
  const busy = status !== null;

  useEffect(() => () => running.current?.abort(), []);

  const close = () => {
    running.current?.abort();
    running.current = null;
    setLink('');
    setStatus(null);
    setError(null);
    setResult(null);
    onClose();
  };

  const submit = async () => {
    // The ref, not `busy`: one tap calls this twice before the screen has redrawn.
    if (!kind || running.current || !link.trim()) return;
    Keyboard.dismiss();
    const controller = new AbortController();
    running.current = controller;
    setError(null);
    setStatus('Reading the playlist…');
    try {
      const imported = await importPlaylist(
        kind,
        link,
        (done, total) => {
          if (!controller.signal.aborted) {
            setStatus(total ? `Finding songs: ${done} of ${total}` : `Reading songs: ${done}`);
          }
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!imported.tracks.length) {
        throw new Error(
          imported.youtubeBlocked
            ? 'YouTube is refusing searches from your network for now. Try again later.'
            : 'None of the songs could be found.',
        );
      }

      const playlist = addPlaylist(imported.name, imported.tracks.map(toSong));
      const count = playlist.songs.length;
      let message = `Added ${count} of ${imported.total} songs to "${playlist.name}".`;
      const missing = imported.missing ?? [];
      if (missing.length) {
        const more = missing.length > 3 ? ` and ${missing.length - 3} more` : '';
        message += ` Not found: ${missing.slice(0, 3).join(', ')}${more}.`;
      }
      if (imported.truncated) message += ' The playlist is longer than what could be read.';
      if (imported.youtubeBlocked) {
        message += ' YouTube is refusing searches for now, so some songs are missing. Import again later for the rest.';
      }
      setResult({ id: playlist.id, message });
      setStatus(null);
      running.current = null;
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : 'Import failed. Try again.');
      setStatus(null);
      running.current = null;
    }
  };

  const open = () => {
    if (!result) return;
    const { id } = result;
    close();
    router.push(`/playlist/${id}`);
  };

  return (
    <Dialog visible={kind !== null} onClose={close} title={kind ? COPY[kind].title : undefined}>
      {result ? (
        <>
          <Text variant="bodySm" color="body">
            {result.message}
          </Text>
          <Button fullWidth label="Open playlist" onPress={open} />
          <Button fullWidth label="Done" variant="secondary" onPress={close} />
        </>
      ) : kind ? (
        <>
          <Text variant="bodySm" color="body">
            {COPY[kind].help}
          </Text>
          <SquircleInput
            value={link}
            onChangeText={(text) => {
              setLink(text);
              setError(null);
            }}
            editable={!busy}
            placeholder={COPY[kind].placeholder}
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
          {busy ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
              <ActivityIndicator color={colors.primary} />
              <Text variant="bodySm">{status}</Text>
            </View>
          ) : null}
          {/*
           * Starts as the finger lands: closing the keyboard can move the button
           * before it lifts, which drops the tap. `onPress` is for screen readers.
           * It stays in place while importing, so a second tap can't hit Cancel.
           */}
          <Button
            fullWidth
            label={busy ? 'Importing…' : 'Import'}
            onPressIn={submit}
            onPress={submit}
            disabled={busy || !link.trim()}
          />
          {busy ? <Button fullWidth label="Cancel" variant="ghost" onPress={close} /> : null}
        </>
      ) : null}
    </Dialog>
  );
}

export default ImportPlaylistDialog;
