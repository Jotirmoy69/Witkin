/**
 * CommunitySettings — how many people use the app. The database also sends who
 * they are and how long they have listened, but only to an admin; everyone else
 * gets the number alone.
 */

import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { ChevronRight, RefreshCw } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { PersonStatsSheet } from '@/components/ui/PersonStatsSheet';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { formatListened } from '@/lib/listeningStats';
import { supabase } from '@/lib/supabase';
import { useAccountStore } from '@/store/accountStore';

interface Person {
  id: string;
  email: string | null;
  name: string | null;
  photo: string | null;
  seconds?: number;
}

interface Community {
  count: number;
  users: Person[] | null;
  /** Everyone's listening added up; admins only. */
  seconds?: number | null;
}

const FIRST = 10;
const AVATAR = 40;

// The last answer and who it was for. A theme change draws the page again, and without
// this the section would be gone until the answer came back, moving what is below it.
let last: { email: string | null; data: Community } | null = null;

function PersonRow({ person, onPress }: { person: Person; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Shows their listening statistics"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        opacity: pressed ? 0.5 : 1,
      })}>
      <View
        style={{
          width: AVATAR,
          height: AVATAR,
          borderRadius: AVATAR / 2,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}>
        <Text variant="titleSm" color="onPrimary">
          {(person.name || person.email || '?')[0].toUpperCase()}
        </Text>
        {person.photo ? (
          <Image source={{ uri: person.photo }} contentFit="cover" style={{ position: 'absolute', width: AVATAR, height: AVATAR }} />
        ) : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="titleSm" numberOfLines={1}>
          {person.name || 'No name'}
        </Text>
        <Text variant="bodySm" color="muted" numberOfLines={1}>
          {person.email}
        </Text>
      </View>
      <Text variant="bodySm" color="body">
        {formatListened(person.seconds ?? 0)}
      </Text>
      <ChevronRight size={18} color={colors.mutedSoft} />
    </Pressable>
  );
}

export function CommunitySettings() {
  const email = useAccountStore((s) => s.email);
  const [data, setData] = useState(() => (last?.email === email ? last.data : null));
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<{ id: string; title: string } | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  /** How the last press of refresh went. */
  const [note, setNote] = useState<string | null>(null);
  // Counts the questions asked, so only the newest answer is shown, and none once the page is left.
  const asked = useRef(0);

  const load = useCallback(async () => {
    const mine = ++asked.current;
    const { data: found } = await supabase.rpc('community');
    if (mine !== asked.current) return null;
    // Offline, the section simply keeps what it had or stays away.
    if (!found) return false;
    // Asked on every visit, and mostly the same answer: then there is nothing to redraw.
    if (last?.email !== email || JSON.stringify(last.data) !== JSON.stringify(found)) {
      last = { email, data: found as Community };
      setData(last.data);
    }
    return true;
  }, [email]);

  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        asked.current++;
        setRefreshing(false);
        setNote(null);
      };
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    const done = await load();
    if (done === null) return;
    setRefreshing(false);
    setNote(done ? `Updated at ${new Date().toLocaleTimeString()}` : 'Could not refresh. Check your connection and try again.');
  };

  if (!data) return null;
  const people = data.users ?? [];

  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text variant="bodySm" color="muted" accessibilityRole="header" style={{ marginLeft: 16, marginBottom: 7 }}>
        Community
      </Text>
      <Squircle style={{ backgroundColor: colors.surfaceCard, borderRadius: 22, paddingHorizontal: 16, paddingVertical: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="displayLg">{data.count.toLocaleString()}</Text>
          {/* Only an admin is sent the people, and only they watch these numbers. */}
          {data.users ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh community"
              accessibilityState={{ busy: refreshing, disabled: refreshing }}
              disabled={refreshing}
              hitSlop={4}
              onPress={() => void refresh()}
              style={({ pressed }) => ({
                width: AVATAR,
                height: AVATAR,
                borderRadius: AVATAR / 2,
                backgroundColor: colors.canvas,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.5 : 1,
              })}>
              {refreshing ? <ActivityIndicator size="small" color={colors.ink} /> : <RefreshCw size={18} color={colors.ink} />}
            </Pressable>
          ) : null}
        </View>
        <Text variant="bodySm" color="body" style={{ marginBottom: people.length ? spacing.sm : 0 }}>
          {data.count === 1 ? 'person uses Witkins' : 'people use Witkins'}
          {typeof data.seconds === 'number' ? ` · ${formatListened(data.seconds)} listened in all` : ''}
        </Text>
        {note ? (
          <Text variant="bodySm" color="muted" accessibilityLiveRegion="polite" style={{ marginBottom: spacing.sm }}>
            {note}
          </Text>
        ) : null}
        {(all ? people : people.slice(0, FIRST)).map((person) => (
          <PersonRow
            key={person.id}
            person={person}
            onPress={() => setPicked({ id: person.id, title: person.name || person.email || 'No name' })}
          />
        ))}
        {people.length > FIRST ? (
          <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={{ paddingVertical: spacing.sm, alignItems: 'center' }}>
            <Text variant="titleSm">{all ? 'Show less' : `See all ${people.length}`}</Text>
          </Pressable>
        ) : null}
      </Squircle>
      <PersonStatsSheet person={picked} onClose={() => setPicked(null)} />
    </View>
  );
}
