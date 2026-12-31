/**
 * CommunitySettings — how many people use the app. The database also sends who
 * they are, but only to an admin; everyone else gets the number alone.
 */

import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { SectionHeader } from '@/components/ui/SectionHeader';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { supabase } from '@/lib/supabase';

interface Person {
  id: string;
  email: string | null;
  name: string | null;
  photo: string | null;
}

interface Community {
  count: number;
  users: Person[] | null;
}

const FIRST = 10;
const AVATAR = 40;

function PersonRow({ person }: { person: Person }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}>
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
        <Text variant="titleSm" color="onDark">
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
    </View>
  );
}

export function CommunitySettings() {
  const [data, setData] = useState<Community | null>(null);
  const [all, setAll] = useState(false);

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
    <View style={{ marginBottom: spacing.xl }}>
      <SectionHeader title="Community" />
      <Squircle
        style={{
          backgroundColor: colors.surfaceCard,
          borderRadius: rounded.lg,
          borderWidth: 1,
          borderColor: colors.hairline,
          paddingHorizontal: spacing.base,
          paddingVertical: spacing.sm,
        }}>
        <Text variant="displayLg">{data.count.toLocaleString()}</Text>
        <Text variant="bodySm" color="body" style={{ marginBottom: people.length ? spacing.sm : 0 }}>
          {data.count === 1 ? 'person uses Witkins' : 'people use Witkins'}
        </Text>
        {(all ? people : people.slice(0, FIRST)).map((person) => (
          <PersonRow key={person.id} person={person} />
        ))}
        {people.length > FIRST ? (
          <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={{ paddingVertical: spacing.sm, alignItems: 'center' }}>
            <Text variant="titleSm">{all ? 'Show less' : `See all ${people.length}`}</Text>
          </Pressable>
        ) : null}
      </Squircle>
    </View>
  );
}
