/**
 * IslandHost - what the Dynamic Island shows: toasts, downloads, other long waits,
 * the offer to install a new release, and tips. A toast covers the rest for as long as it lasts.
 */

import { AlertCircle, CheckCircle2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DynamicIsland } from '@/components/ui/DynamicIsland';
import { BusyMini, SongsMini, UpdateMini } from '@/components/ui/IslandMini';
import { Text } from '@/components/ui/Text';
import { TipNotice } from '@/components/ui/TipNotice';
import { UpdateNotice } from '@/components/ui/UpdateNotice';
import { colors, spacing } from '@/design/tokens';
import { useBusyStore } from '@/store/busyStore';
import { useDownloadStore } from '@/store/downloadStore';
import { useTipStore } from '@/store/tipStore';
import { useToastStore } from '@/store/toastStore';
import { useUpdateStore } from '@/store/updateStore';

const ICON = 18;
/** Everything in a toast except its message. */
const TOAST_CHROME = spacing.base * 2 + spacing.sm * 2 + ICON * 2;
/** The update stays open this long after its download starts, then tucks away. */
const SHRINK_AFTER_MS = 2000;

export function IslandHost() {
  const message = useToastStore((s) => s.message);
  const tone = useToastStore((s) => s.tone);
  const dismiss = useToastStore((s) => s.dismiss);
  const hasUpdate = useUpdateStore((s) => s.update !== null);
  const tip = useTipStore((s) => s.tip);

  const updating = useUpdateStore((s) => s.progress !== null);
  const hasSongs = useDownloadStore((s) => s.run !== null);

  // The newest wait that has gone on long enough to show.
  const wait = useBusyStore((s) => s.tasks.findLast((t) => t.visible));

  const [tucked, setTucked] = useState(false);
  if (!updating && tucked) setTucked(false);
  useEffect(() => {
    if (!updating) return;
    const timer = setTimeout(() => setTucked(true), SHRINK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [updating]);

  const view = message
    ? 'toast'
    : updating
      ? tucked
        ? 'update-mini'
        : 'update'
      : hasSongs
        ? 'songs'
        : wait
          ? 'busy'
          : hasUpdate
            ? 'update'
            : tip
              ? 'tip'
              : null;
  const viewKey = view === 'toast' ? `toast:${tone}:${message}` : view === 'tip' ? `tip:${tip?.id}` : view;

  return (
    <DynamicIsland host viewKey={viewKey} compact={view === 'update-mini' || view === 'songs' || view === 'busy'}>
      {(maxWidth) =>
        view === 'update-mini' ? (
          <UpdateMini />
        ) : view === 'songs' ? (
          <SongsMini />
        ) : view === 'busy' && wait ? (
          <BusyMini label={wait.label} progress={wait.progress} />
        ) : message ? (
          <View
            style={styles.toast}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite">
            {tone === 'error' ? (
              <AlertCircle size={ICON} color={colors.semanticError} />
            ) : (
              <CheckCircle2 size={ICON} color={colors.onDark} />
            )}
            <Text variant="bodySm" color="onDark" style={{ maxWidth: maxWidth - TOAST_CHROME }}>
              {message}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss message"
              onPress={dismiss}
              hitSlop={12}>
              <X size={ICON} color={colors.onDarkSoft} />
            </Pressable>
          </View>
        ) : view === 'tip' && tip ? (
          <TipNotice tip={tip} width={maxWidth} />
        ) : (
          <UpdateNotice width={maxWidth} />
        )
      }
    </DynamicIsland>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
  },
});

