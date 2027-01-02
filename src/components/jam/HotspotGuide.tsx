/** HotspotGuide — how to jam with no internet, for the host and for friends. */

import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useJamStore } from '@/store/jamStore';

const ROLES = [
  { id: 'host', label: 'I’m hosting' },
  { id: 'guest', label: 'I’m joining' },
] as const;

const STEPS = {
  host: [
    ['Turn on your hotspot', 'In your phone’s quick settings. No mobile data is needed.'],
    ['Let friends connect', 'They join your hotspot from their Wi-Fi list.'],
    ['Host the jam', 'Then play songs you have downloaded, played recently, or that are on your phone.'],
  ],
  guest: [
    ['Join the host’s hotspot', 'From Wi-Fi settings. If asked, stay connected even without internet.'],
    ['Turn mobile data off', 'Otherwise your phone may not look on the hotspot.'],
    ['Join the jam', 'Once the host has started it. Songs come over from their phone.'],
  ],
};

export function HotspotGuide({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [role, setRole] = useState<'host' | 'guest'>('host');
  const { hostOffline, joinOffline } = useJamStore();

  return (
    <Sheet visible={visible} onClose={onClose}>
      <ScrollFade color={colors.surfaceCard}>
        {(fade) => (
          <ScrollView {...fade} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.lg }}>
            <View style={{ gap: spacing.xs }}>
              <Text variant="displayMd" accessibilityRole="header">
                Jam without internet
              </Text>
              <Text variant="bodySm" color="body">
                One phone’s hotspot connects everyone. Each of you needs Witkin, signed in once before.
              </Text>
            </View>
            <SegmentedControl options={ROLES} value={role} onChange={setRole} />
            <View style={{ gap: spacing.base }}>
              {STEPS[role].map(([title, detail], i) => (
                <View key={title} style={{ flexDirection: 'row', gap: spacing.md }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                    <Text variant="titleSm" color="onPrimary">
                      {i + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="titleSm">{title}</Text>
                    <Text variant="bodySm" color="muted">
                      {detail}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
            <Button
              label={role === 'host' ? 'OK, host the jam' : 'OK, join the jam'}
              fullWidth
              onPress={() => {
                onClose();
                void (role === 'host' ? hostOffline() : joinOffline());
              }}
            />
          </ScrollView>
        )}
      </ScrollFade>
    </Sheet>
  );
}
