/** One account's listening statistics, shown to an admin. */

import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { ScrollFade } from '@/components/ui/ScrollFade';
import { Sheet } from '@/components/ui/Sheet';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { formatListened, lastDays, top, type StatsData } from '@/lib/listeningStats';
import { supabase } from '@/lib/supabase';

interface Report {
  joined: string | null;
  seen: string | null;
  stats: Partial<StatsData> | null;
  playlists: number | null;
  liked: number | null;
}

const day = (value: string | null) => (value ? new Date(value).toLocaleDateString() : '—');

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <Squircle style={{ width: '48%', flexGrow: 1, backgroundColor: colors.canvas, borderRadius: 18, padding: spacing.sm }}>
      <Text variant="bodySm" color="muted">
        {label}
      </Text>
      <Text variant="titleMd" numberOfLines={1}>
        {value}
      </Text>
    </Squircle>
  );
}

function Ranking({ title, rows }: { title: string; rows: { name: string; detail?: string; seconds: number; plays: number }[] }) {
  if (!rows.length) return null;
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="bodySm" color="muted" accessibilityRole="header">
        {title}
      </Text>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text variant="bodySm" color="muted" style={{ width: 18 }}>
            {i + 1}
          </Text>
          <View style={{ flex: 1 }}>
            <Text variant="titleSm" numberOfLines={1}>
              {row.name}
            </Text>
            {row.detail ? (
              <Text variant="bodySm" color="muted" numberOfLines={1}>
                {row.detail}
              </Text>
            ) : null}
          </View>
          <Text variant="bodySm" color="body">
            {formatListened(row.seconds)} · {row.plays} {row.plays === 1 ? 'play' : 'plays'}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Details({ id }: { id: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    void supabase.rpc('user_report', { account: id }).then(({ data }) => {
      if (!current) return;
      if (data) setReport(data as Report);
      else setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [id]);

  if (!report) {
    return failed ? (
      <Text variant="bodySm" color="body">
        Could not load. Check your connection and try again.
      </Text>
    ) : (
      <ActivityIndicator color={colors.ink} />
    );
  }

  const stats = report.stats ?? {};
  const week = lastDays(stats.days ?? {}, 7);
  const songs = top(stats.songs ?? {}, 'seconds', 5);
  const artists = top(stats.artists ?? {}, 'seconds', 5);

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        <Figure label="Total listened" value={formatListened(stats.totalSeconds ?? 0)} />
        <Figure label="Last 7 days" value={formatListened(week.reduce((sum, d) => sum + d.seconds, 0))} />
        <Figure label="Today" value={formatListened(week[6].seconds)} />
        <Figure label="Last seen" value={day(report.seen)} />
        <Figure label="Playlists" value={String(report.playlists ?? 0)} />
        <Figure label="Liked songs" value={String(report.liked ?? 0)} />
      </View>
      <Ranking title="Top songs" rows={songs.map((s) => ({ name: s.title, detail: s.artist, seconds: s.seconds, plays: s.plays }))} />
      <Ranking title="Top artists" rows={artists} />
      <Text variant="bodySm" color="muted">
        Joined {day(report.joined)}
      </Text>
    </>
  );
}

export function PersonStatsSheet({ person, onClose }: { person: { id: string; title: string } | null; onClose: () => void }) {
  // Kept while the sheet slides away, so it does not empty itself on the way down.
  const [shown, setShown] = useState(person);
  if (person && person !== shown) setShown(person);

  return (
    <Sheet visible={!!person} onClose={onClose}>
      <ScrollFade color={colors.surfaceCard}>
        {(fade) => (
          <ScrollView
            {...fade}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.base }}>
            {shown ? (
              <>
                <Text variant="titleMd" numberOfLines={1}>
                  {shown.title}
                </Text>
                <Details key={shown.id} id={shown.id} />
              </>
            ) : null}
          </ScrollView>
        )}
      </ScrollFade>
    </Sheet>
  );
}
