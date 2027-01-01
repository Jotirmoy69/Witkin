/** UpdateNotice - the Dynamic Island's "Update available" content. */

import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, sizes, spacing, themed } from '@/design/tokens';
import { useUpdateStore } from '@/store/updateStore';

const action = Platform.select({ ios: 'Download', android: 'Update', default: 'Restart' });
const how = Platform.select({
  ios: 'Update it in SideStore or AltStore, or install the new IPA over this app.',
  android: 'Android will ask you to confirm the install.',
  default: 'It goes in when you close the app, or restart now.',
});

export function UpdateNotice({ width }: { width: number }) {
  const version = useUpdateStore((s) => s.update?.version);
  const progress = useUpdateStore((s) => s.progress);
  const install = useUpdateStore((s) => s.install);
  const dismiss = useUpdateStore((s) => s.dismiss);

  return (
    <View style={[styles.notice, { width }]} accessibilityLiveRegion="polite">
      <Text variant="titleMd" color="onDark">
        Update available
      </Text>
      <Text variant="bodySm" color="onDarkSoft">
        {`Version ${version} is ready. ${how}`}
      </Text>
      <View style={styles.actions}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Later"
          onPress={dismiss}
          style={styles.later}>
          <Text variant="button" color="onDark">
            Later
          </Text>
        </PressableScale>
        <Button
          label={progress === null ? action : `Downloading ${Math.round(progress * 100)}%`}
          variant="secondary"
          onPress={() => void install()}
        />
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  notice: { padding: spacing.md, gap: spacing.xs },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.xs },
  later: {
    height: sizes.buttonHeight,
    paddingHorizontal: spacing.md,
    borderRadius: rounded.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceDarkElevated,
  },
}));
