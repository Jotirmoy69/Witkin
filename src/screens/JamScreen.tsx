/**
 * JamScreen — start or join a room, see who is in it, and line your sound up.
 * Songs are picked the usual way anywhere in the app; everyone hears them.
 */

import { router } from 'expo-router';
import { ChevronLeft, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button, HeaderActionButton, IconButton } from '@/components/ui/Button';
import { Squircle, SquircleInput } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { accountsAvailable } from '@/lib/supabase';
import { useJamStore } from '@/store/jamStore';

function Card({ children }: { children: React.ReactNode }) {
  return (
    <Squircle
      style={{
        backgroundColor: colors.surfaceCard,
        borderRadius: rounded.lg,
        borderWidth: 1,
        borderColor: colors.hairline,
        padding: spacing.base,
        gap: spacing.sm,
        marginBottom: spacing.base,
      }}>
      {children}
    </Squircle>
  );
}

export function JamScreen() {
  const { code, isHost, joining, members, nudgeMs, start, join, leave, nudge } = useJamStore();
  const [typed, setTyped] = useState('');

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
        <HeaderActionButton label="Back" onPress={() => router.navigate('/')}>
          <ChevronLeft size={22} color={colors.body} />
        </HeaderActionButton>
        <Text variant="displayLg">Jam</Text>
      </View>

      {!accountsAvailable ? (
        <Card>
          <Text variant="bodySm" color="body">
            Jam works in the Android app.
          </Text>
        </Card>
      ) : code ? (
        <>
          <Card>
            <Text variant="captionUpper" color="muted">
              Jam code
            </Text>
            <Text variant="displayLg" selectable style={{ letterSpacing: 6 }}>
              {code}
            </Text>
            <Text variant="bodySm" color="body">
              {isHost ? 'Friends join with this code.' : "You're listening together."} Anyone can play, pause, skip or add songs.
            </Text>
            <Button label="Share code" onPress={() => void Share.share({ message: `Join my Witkins jam with code ${code}` })} />
          </Card>

          <Card>
            <Text variant="captionUpper" color="muted">
              Listening · {members.length}
            </Text>
            {members.map((m) => (
              <Text key={m.id} variant="titleSm">
                {m.name}
                {m.host ? ' · host' : ''}
              </Text>
            ))}
          </Card>

          {isHost ? null : (
            // The others are timed against the host.
            <Card>
              <Text variant="captionUpper" color="muted">
                Sound timing
              </Text>
              <Text variant="bodySm" color="body">
                Hearing it later than the others? Press +.
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg }}>
                <IconButton label="Play later" onPress={() => nudge(-50)}>
                  <Minus size={22} color={colors.ink} />
                </IconButton>
                <Text variant="titleMd" style={{ fontVariant: ['tabular-nums'], minWidth: 90, textAlign: 'center' }}>
                  {nudgeMs > 0 ? '+' : ''}
                  {nudgeMs} ms
                </Text>
                <IconButton label="Play earlier" onPress={() => nudge(50)}>
                  <Plus size={22} color={colors.ink} />
                </IconButton>
              </View>
            </Card>
          )}

          <Button label={isHost ? 'End jam' : 'Leave jam'} variant="secondary" onPress={leave} />
        </>
      ) : (
        <>
          <Card>
            <Text variant="titleMd">Listen together</Text>
            <Text variant="bodySm" color="body">
              Start a jam and send the code to your friends.
            </Text>
            <Button label={joining ? 'Please wait...' : 'Start a jam'} onPress={() => !joining && void start()} />
          </Card>
          <Card>
            <Text variant="titleMd">Join a friend</Text>
            <SquircleInput
              value={typed}
              onChangeText={(t) => setTyped(t.toUpperCase())}
              accessibilityLabel="Jam code"
              placeholder="Enter the code"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              onSubmitEditing={() => void join(typed)}
              style={{
                color: colors.ink,
                backgroundColor: colors.canvas,
                borderRadius: rounded.md,
                borderWidth: 1,
                borderColor: colors.hairline,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.sm,
                fontFamily: fonts.interRegular,
                fontSize: 17,
                letterSpacing: 3,
              }}
            />
            <Button label="Join" variant="secondary" onPress={() => !joining && void join(typed)} />
          </Card>
        </>
      )}
    </Screen>
  );
}

export default JamScreen;
