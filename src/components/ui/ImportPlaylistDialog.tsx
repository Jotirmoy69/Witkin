/**
 * ImportPlaylistDialog - paste a public Spotify or YouTube playlist link and
 * save it as a playlist in the Library. A long import carries on in the island;
 * closing the dialog before then, or on opening it again, cancels it.
 */

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, View } from 'react-native';

import { SquircleInput } from '@/components/ui/Squircle';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { SPOTIFY_LIMIT, type ImportKind } from '@/sources/playlistImport';
import { useImportStore } from '@/store/importStore';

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

/** The dialog stays this long once the import starts. */
const TUCK_AFTER_MS = 2000;

/** What the dialog shows. Only while it is open, so a running import never redraws the page behind it. */
function ImportForm({ kind, onTucked, close }: { kind: ImportKind; onTucked: () => void; close: () => void }) {
  const [link, setLink] = useState('');
  const job = useImportStore();
  const mine = job.kind === kind;
  const status = mine ? job.status : null;
  const error = mine ? job.error : null;
  const result = mine ? job.result : null;
  const busy = status !== null;
  const { tucked, tuck } = job;

  // A long import is left to the island. Opened again, the dialog stays, to cancel from.
  useEffect(() => {
    if (!busy || tucked) return;
    const timer = setTimeout(() => {
      tuck();
      onTucked();
    }, TUCK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [busy, tucked, tuck, onTucked]);

  const submit = () => {
    if (!link.trim()) return;
    Keyboard.dismiss();
    void job.start(kind, link);
  };

  const open = () => {
    if (!result) return;
    const { id } = result;
    close();
    router.push(`/playlist/${id}`);
  };

  if (result) {
    return (
      <>
        <Text variant="bodySm" color="body">
          {result.message}
        </Text>
        <Button fullWidth label="Open playlist" onPress={open} />
        <Button fullWidth label="Done" variant="secondary" onPress={close} />
      </>
    );
  }

  return (
    <>
      <Text variant="bodySm" color="body">
        {COPY[kind].help}
      </Text>
      <SquircleInput
        value={link}
        onChangeText={(text) => {
          setLink(text);
          if (error) job.reset();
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
          <ActivityIndicator color={colors.muted} />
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
  );
}

export function ImportPlaylistDialog({ kind, onClose }: ImportPlaylistDialogProps) {
  const close = () => {
    useImportStore.getState().reset();
    onClose();
  };

  return (
    <Dialog visible={kind !== null} onClose={close} title={kind ? COPY[kind].title : undefined}>
      {kind ? <ImportForm kind={kind} onTucked={onClose} close={close} /> : null}
    </Dialog>
  );
}

export default ImportPlaylistDialog;
