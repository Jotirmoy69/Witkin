/**
 * A jam with no internet: the host's phone serves a hotspot, and everyone on it
 * talks straight to the host over TCP. Guests have no way to stream, so the host
 * also hands them the song files, a piece at a time.
 *
 * The socket library and the file access are passed in, so this runs under Node too.
 */

import type { JamMessage } from './jam';

export const HOTSPOT_PORT = 47821;
/** Bytes of a song sent at a time. */
export const PIECE = 128 * 1024;
const RETRY_MS = 15000;

export interface Peer {
  id: string;
  name: string;
  host?: boolean;
}

type Wire =
  | { k: 'join'; id: string; name: string }
  | { k: 'peers'; peers: Peer[] }
  | { k: 'jam'; m: JamMessage }
  | { k: 'need'; song: string; offset: number }
  | { k: 'piece'; song: string; offset: number; size: number; data: string }
  | { k: 'none'; song: string };

/** The part of a socket used here; Node's and react-native-tcp-socket's both fit. */
export interface Socket {
  write(data: string): unknown;
  destroy(): unknown;
  on(event: string, listener: (...args: any[]) => void): unknown;
}

export interface Net {
  createServer(onSocket: (socket: any) => void): {
    listen(options: { port: number; host: string }, done?: () => void): unknown;
    close(): unknown;
    on(event: string, listener: (...args: any[]) => void): unknown;
  };
  createConnection(options: { port: number; host: string; connectTimeout?: number }, done?: () => void): any;
}

/** One line of JSON per message, plain ASCII so no character is ever cut in two. */
export function encode(message: Wire) {
  return `${JSON.stringify(message).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`;
}

export function reader(onMessage: (message: Wire) => void) {
  let parts: string[] = [];
  return (chunk: unknown) => {
    const lines = String(chunk).split('\n');
    for (let i = 0; i < lines.length; i++) {
      parts.push(lines[i]);
      if (i === lines.length - 1) break;
      const line = parts.join('');
      parts = [];
      try {
        if (line) onMessage(JSON.parse(line) as Wire);
      } catch {
        // Something else is talking on this port.
      }
    }
  };
}

export interface HostOptions {
  net: Net;
  port?: number;
  /** Listed to the guests along with each other. */
  me?: Peer;
  /** A piece of a shared song, or null when this phone has no file for it. */
  read: (song: string, offset: number, length: number) => Promise<{ data: string; size: number } | null>;
  onMessage: (message: JamMessage) => void;
  onPeers: (peers: Peer[]) => void;
  onError: () => void;
}

export function hostHotspot({ net, port = HOTSPOT_PORT, me, read, onMessage, onPeers, onError }: HostOptions) {
  const guests = new Map<Socket, Peer | null>();
  const peers = () => [...guests.values()].filter((p): p is Peer => !!p);
  const toAll = (message: Wire, except?: Socket) => {
    const line = encode(message);
    for (const [socket, peer] of guests) if (peer && socket !== except) socket.write(line);
  };
  const changed = () => {
    onPeers(peers());
    toAll({ k: 'peers', peers: me ? [{ ...me, host: true }, ...peers()] : peers() });
  };

  const server = net.createServer((socket: Socket) => {
    guests.set(socket, null);
    const gone = () => {
      if (guests.delete(socket)) changed();
    };
    socket.on('error', gone);
    socket.on('end', gone);
    socket.on('close', gone);
    socket.on(
      'data',
      reader((wire) => {
        if (wire.k === 'join') {
          guests.set(socket, { id: String(wire.id), name: String(wire.name).slice(0, 40) });
          changed();
        } else if (wire.k === 'jam') {
          // Guests only listen: their questions and reactions pass, their controls don't.
          if (wire.m.type === 'state') return;
          if (wire.m.type === 'react') toAll(wire, socket);
          onMessage(wire.m);
        } else if (wire.k === 'need') {
          void read(wire.song, wire.offset, PIECE)
            .catch(() => null)
            .then((piece) => {
              if (!guests.has(socket)) return;
              socket.write(encode(piece ? { k: 'piece', song: wire.song, offset: wire.offset, ...piece } : { k: 'none', song: wire.song }));
            });
        }
      }),
    );
  });
  server.on('error', onError);
  server.listen({ port, host: '0.0.0.0' });

  return {
    send: (message: JamMessage) => toAll({ k: 'jam', m: message }),
    close: () => {
      for (const socket of guests.keys()) socket.destroy();
      guests.clear();
      server.close();
    },
  };
}

/** Every other address on the same network; a hotspot's host is one of them. */
export function neighbours(own: string) {
  const match = /^(\d+\.\d+\.\d+)\.(\d+)$/.exec(own);
  if (!match || own === '0.0.0.0' || own.startsWith('127.')) return [];
  // Hosts are usually low numbers, so those are tried first.
  return Array.from({ length: 254 }, (_, i) => i + 1)
    .filter((n) => n !== Number(match[2]))
    .map((n) => `${match[1]}.${n}`);
}

/** Tries the addresses a few dozen at a time; gives the first socket that opens. */
export async function findHost(net: Net, addresses: string[], port = HOTSPOT_PORT, waitMs = 1500, together = 40): Promise<Socket | null> {
  for (let at = 0; at < addresses.length; at += together) {
    const found = await new Promise<Socket | null>((resolve) => {
      let left = 0;
      let winner: Socket | null = null;
      const tries: Socket[] = [];
      const finish = () => {
        clearTimeout(timer);
        for (const socket of tries) if (socket !== winner) socket.destroy();
        resolve(winner);
      };
      const timer = setTimeout(finish, waitMs);
      for (const host of addresses.slice(at, at + together)) {
        left++;
        const socket: Socket = net.createConnection({ port, host, connectTimeout: waitMs }, () => {
          if (winner) return;
          winner = socket;
          finish();
        });
        socket.on('error', () => {
          if (--left === 0 && !winner) finish();
        });
        tries.push(socket);
      }
    });
    if (found) return found;
  }
  return null;
}

export interface GuestOptions {
  socket: Socket;
  me: Peer;
  /** Starts a new file for this song; `write` adds to it, `done` gives its address. */
  create: (song: string) => { write: (base64: string) => void; done: () => string };
  onMessage: (message: JamMessage) => void;
  onPeers: (peers: Peer[]) => void;
  onSong: (song: string, uri: string | null) => void;
  onClose: () => void;
}

export function guestHotspot({ socket, me, create, onMessage, onPeers, onSong, onClose }: GuestOptions) {
  const queue: string[] = [];
  const asked = new Set<string>();
  let current: { song: string; file: ReturnType<typeof create>; offset: number } | null = null;
  let closed = false;
  const retries: ReturnType<typeof setTimeout>[] = [];

  const write = (message: Wire) => socket.write(encode(message));
  const ask = () => {
    if (current || closed) return;
    const song = queue.shift();
    if (song === undefined) return;
    current = { song, file: create(song), offset: 0 };
    write({ k: 'need', song, offset: 0 });
  };
  const finish = (uri: string | null) => {
    const song = current!.song;
    current = null;
    // The host may still be getting it; it can be asked for again in a while.
    if (!uri) retries.push(setTimeout(() => asked.delete(song), RETRY_MS));
    onSong(song, uri);
    ask();
  };
  const gone = () => {
    if (closed) return;
    closed = true;
    retries.forEach(clearTimeout);
    onClose();
  };

  socket.on('error', gone);
  // Comes before 'close', which can wait a long time behind other connections.
  socket.on('end', gone);
  socket.on('close', gone);
  socket.on(
    'data',
    reader((wire) => {
      if (wire.k === 'jam') onMessage(wire.m);
      else if (wire.k === 'peers') onPeers(wire.peers);
      else if (wire.k === 'none' && current?.song === wire.song) finish(null);
      else if (wire.k === 'piece' && current?.song === wire.song && current.offset === wire.offset) {
        try {
          current.file.write(wire.data);
          current.offset += Math.min(PIECE, wire.size - wire.offset);
          if (current.offset >= wire.size) finish(current.file.done());
          else write({ k: 'need', song: wire.song, offset: current.offset });
        } catch {
          // No room left on this phone.
          finish(null);
        }
      }
    }),
  );
  write({ k: 'join', ...me });

  return {
    send: (message: JamMessage) => write({ k: 'jam', m: message }),
    /** Songs to fetch, most wanted first. Each is asked for once. */
    want: (songs: string[]) => {
      const fresh = songs.filter((song) => !asked.has(song));
      fresh.forEach((song) => asked.add(song));
      queue.unshift(...fresh);
      ask();
    },
    close: () => {
      closed = true;
      retries.forEach(clearTimeout);
      socket.destroy();
    },
  };
}
