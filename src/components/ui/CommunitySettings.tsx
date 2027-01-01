/**
 * CommunitySettings — how many people use the app. The database also sends who
 * they are and how long they have listened, but only to an admin; everyone else
 * gets the number alone.
 */

import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { PersonStatsSheet } from '@/components/ui/PersonStatsSheet';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { formatListened } from '@/lib/listeningStats';
import { supabase } from '@/lib/supabase';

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
  const [data, setData] = useState<Community | null>(null);
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<{ id: string; title: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let current = true;
      // Offline, the section simply keeps what it had or stays away.
      void supabase.rpc('community').then(({ data: found }) => {
        if (current && found) setData(found as Community);
      });
      return () => {
        current = false;
      };
    }, []),
  );

  if (!data) return null;
  const people = data.users ?? [];

  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text variant="bodySm" color="muted" accessibilityRole="header" style={{ marginLeft: 16, marginBottom: 7 }}>
        Community
      </Text>
      <Squircle style={{ backgroundColor: colors.surfaceCard, borderRadius: 22, paddingHorizontal: 16, paddingVertical: spacing.sm }}>
        <Text variant="displayLg">{data.count.toLocaleString()}</Text>
        <Text variant="bodySm" color="body" style={{ marginBottom: people.length ? spacing.sm : 0 }}>
          {data.count === 1 ? 'person uses Witkins' : 'people use Witkins'}
          {typeof data.seconds === 'number' ? ` · ${formatListened(data.seconds)} listened in all` : ''}
        </Text>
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
