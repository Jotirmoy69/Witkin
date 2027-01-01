/**
 * Combining changes made on two devices. Each remembers how the library looked
 * when it last matched the cloud, so what was added here and what was removed
 * there can be told apart. Only ids and short prints are remembered, as the
 * phone's storage is small.
 */

import type { CloudLibrary } from '@/lib/cloudLibrary';
import type { Playlist } from '@/types';

export interface LibraryBase {
  playlists: { id: string; songs: string[]; prints: Record<string, string> }[];
  likedSongs: string[];
  likedArtists: string[];
}

type Row = { id: string };

/** The same text for the same contents, whatever order the database gave the keys in. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join()}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    return `{${entries.sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}:${stable(v)}`).join()}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export const sameContents = (a: unknown, b: unknown) => stable(a) === stable(b);

/** Length and FNV-1a: enough to tell whether something has changed. */
function print(value: unknown): string {
  const text = stable(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}:${hash >>> 0}`;
}

const ids = (rows: Row[]) => rows.map((row) => row.id);

function printsOf({ id: _id, songs: _songs, ...fields }: Playlist): Record<string, string> {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined).map(([key, value]) => [key, print(value)]),
  );
}

export function toBase(library: CloudLibrary): LibraryBase {
  return {
    playlists: library.playlists.map((p) => ({ id: p.id, songs: ids(p.songs), prints: printsOf(p) })),
    likedSongs: ids(library.likedSongs),
    likedArtists: ids(library.likedArtists),
  };
}

/**
 * `edited` are rows changed on the side that still has them: those are kept even
 * when the other side removed them, as losing work is worse than an extra row.
 */
function mergeRows<T extends Row>(base: string[], mine: T[], theirs: T[], combine: (mine: T, theirs: T) => T, edited: (row: T) => boolean = () => false): T[] {
  const known = new Set(base);
  const here = new Map(mine.map((row) => [row.id, row]));
  const there = new Map(theirs.map((row) => [row.id, row]));
  const keep = (row: T, other: Map<string, T>) => other.has(row.id) || !known.has(row.id) || edited(row);

  // Whoever moved things around decides the order; the other's additions find their neighbours.
  const shared = base.filter((id) => here.has(id));
  const moved = ids(mine).filter((id) => known.has(id)).join() !== shared.join();
  const [first, firstOther, second, secondOther] = moved ? [mine, there, theirs, here] : [theirs, here, mine, there];

  const result = first.filter((row) => keep(row, firstOther));
  const placed = new Set(ids(result));
  second.forEach((row, i) => {
    if (placed.has(row.id) || !keep(row, secondOther)) return;
    let at = 0;
    for (let before = i - 1; before >= 0; before--) {
      const found = result.findIndex((r) => r.id === second[before].id);
      if (found >= 0) {
        at = found + 1;
        break;
      }
    }
    result.splice(at, 0, row);
    placed.add(row.id);
  });
  return result.map((row) => {
    const a = here.get(row.id);
    const b = there.get(row.id);
    return a && b ? combine(a, b) : row;
  });
}

const takeMine = <T,>(mine: T) => mine;

function mergePlaylist(base: LibraryBase['playlists'][number] | undefined, mine: Playlist, theirs: Playlist): Playlist {
  const result: Record<string, unknown> = { ...theirs };
  const before = base?.prints ?? {};
  const now = printsOf(mine);
  // A field changed here wins; one left alone follows the other device.
  for (const key of new Set([...Object.keys(now), ...Object.keys(before)])) {
    if (now[key] !== before[key]) result[key] = mine[key as keyof Playlist];
  }
  return { ...(result as unknown as Playlist), id: mine.id, songs: mergeRows(base?.songs ?? [], mine.songs, theirs.songs, takeMine) };
}

/** What both devices did since `base`. */
export function mergeChanges(base: LibraryBase, mine: CloudLibrary, theirs: CloudLibrary): CloudLibrary {
  const before = new Map(base.playlists.map((p) => [p.id, p]));
  const edited = (p: Playlist) => {
    const old = before.get(p.id);
    return !!old && (ids(p.songs).join() !== old.songs.join() || !sameContents(printsOf(p), old.prints));
  };
  return {
    playlists: mergeRows(ids(base.playlists), mine.playlists, theirs.playlists, (a, b) => mergePlaylist(before.get(a.id), a, b), edited),
    likedSongs: mergeRows(base.likedSongs, mine.likedSongs, theirs.likedSongs, takeMine),
    likedArtists: mergeRows(base.likedArtists, mine.likedArtists, theirs.likedArtists, takeMine),
  };
}
