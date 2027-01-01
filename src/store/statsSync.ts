/**
 * statsSync — one listening total for an account used on a phone and a PC.
 *
 * Each device keeps apart what it has heard since it last shared (`unsent`), adds that
 * to the saved total, and shows the result. The total is replaced only if nobody else
 * has written since it was read; otherwise it is read and added to again.
 *
 * Versions up to 1.4.0 write their own numbers over the total. Those rows have no
 * `turns`, and then the larger of each number is kept, which never counts anything twice.
 */

import { addStats, isNoStats, lessStats, mostStats, NO_STATS, type StatsData } from '@/lib/listeningStats';
import { supabase } from '@/lib/supabase';
import { useListeningStore } from '@/store/listeningStore';
import { writeAll } from '@/store/savedJson';

type Saved = Partial<StatsData> & { turns?: Record<string, number> };

const TRIES = 4;

const plain = ({ totalSeconds, days, songs, artists, since }: StatsData): StatsData => ({ totalSeconds, days, songs, artists, since });

/** Takes in the saved total, and works out what of this device's is still missing from it. */
function takeIn(row: { value: Saved; updated_at: string } | null) {
  useListeningStore.setState((s) => {
    const { turns, ...saved } = row?.value ?? {};
    const total = plain({ ...NO_STATS, ...saved });
    const arrived = s.sending && turns?.[s.device] === s.turn;
    const unsent = s.unsent && (arrived ? lessStats(s.unsent, s.sending!) : s.unsent);
    const all = turns && unsent ? addStats(total, unsent) : mostStats(total, plain(s));
    return {
      ...all,
      unsent: turns && unsent ? unsent : lessStats(all, total),
      sending: null,
      seenAt: row?.updated_at ?? null,
      turns: turns ?? {},
    };
  });
}

export async function syncStats(user: string): Promise<void> {
  const row = () => supabase.from('user_state').select('value, updated_at').eq('user_id', user).eq('key', 'stats').maybeSingle();

  for (let tried = 0; tried < TRIES; tried++) {
    const before = useListeningStore.getState();
    let known = before.seenAt !== null && before.unsent !== null && before.sending === null;
    if (known && isNoStats(before.unsent!)) {
      const { data, error } = await supabase
        .from('user_state')
        .select('updated_at')
        .eq('user_id', user)
        .eq('key', 'stats')
        .maybeSingle();
      if (error) throw error;
      if (data?.updated_at === before.seenAt) return;
      known = false;
    }
    if (!known) {
      const { data, error } = await row();
      if (error) throw error;
      takeIn(data);
    }

    const s = useListeningStore.getState();
    const sending = s.unsent!;
    if (isNoStats(sending)) return;
    const turn = s.turn + 1;
    const turns = { ...s.turns, [s.device]: turn };
    const value = { ...plain(s), turns };
    useListeningStore.setState({ sending, turn });
    // If the app is closed before the answer, it must still know it had asked.
    writeAll();

    const table = supabase.from('user_state');
    const { data, error } = s.seenAt
      ? await table.update({ value }).eq('user_id', user).eq('key', 'stats').eq('updated_at', s.seenAt).select('updated_at')
      : await table.upsert({ user_id: user, key: 'stats', value }, { onConflict: 'user_id,key', ignoreDuplicates: true }).select('updated_at');
    if (error) throw error;
    if (data.length) {
      useListeningStore.setState((now) => ({
        unsent: lessStats(now.unsent ?? NO_STATS, sending),
        sending: null,
        seenAt: data[0].updated_at,
        turns,
      }));
      writeAll();
      return;
    }
    // Another device was first: read again, with this one's part still to add.
    useListeningStore.setState({ sending: null, seenAt: null });
  }
}
