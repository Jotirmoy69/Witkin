/** After a reinstall: the downloaded files are gone, so offer to fetch them again. */

import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/design/tokens';
import { useCloudStateStore } from '@/store/cloudStateStore';

export function RestoreDownloadsPrompt() {
  const ask = useCloudStateStore((s) => s.ask);
  const count = useCloudStateStore((s) => s.downloads.length);
  const downloadAgain = useCloudStateStore((s) => s.downloadAgain);
  const notNow = useCloudStateStore((s) => s.notNow);

  return (
    <Dialog visible={ask && count > 0} onClose={notNow} title="Download your songs again?">
      <Text variant="bodySm" color="body">
        You had {count} {count === 1 ? 'song' : 'songs'} downloaded. Downloading uses data.
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.base }}>
        <Button label="Not now" variant="secondary" onPress={notNow} />
        <Button label="Download" onPress={() => void downloadAgain()} />
      </View>
    </Dialog>
  );
}
