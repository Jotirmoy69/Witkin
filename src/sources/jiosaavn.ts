import CryptoJS from 'crypto-js';

import { SourceError, type MusicSource, type Quality, type Track } from './types';

const BASE = 'https://www.jiosaavn.com/api.php?_format=json&_marker=0&api_version=4&ctx=web6dot0';
/** Fixed key JioSaavn's own web player uses to scramble media URLs. */
const MEDIA_KEY = CryptoJS.enc.Utf8.parse('38346591');
const BITRATE: Record<Quality, number> = { low: 96, medium: 160, high: 320 };

async function call(params: Record<string, string>, signal?: AbortSignal): Promise<any> {
  const query = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  const res = await fetch(`${BASE}&${query}`, { signal });
  if (!res.ok) throw new SourceError('jiosaavn', `JioSaavn returned ${res.status}`);
  return res.json();
}

const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', '#039': "'" };
const decode = (text = '') => text.replace(/&(quot|amp|lt|gt|#039);/g, (_, e) => ENTITIES[e]);

function toTrack(song: any): Track {
  const info = song.more_info ?? {};
  const artists: string[] = (info.artistMap?.primary_artists ?? []).map((a: any) => a.name);
  return {
    source: 'jiosaavn',
    id: song.id,
    title: decode(song.title),
    artist: decode(artists.join(', ') || song.subtitle),
    album: decode(info.album) || undefined,
    artwork: String(song.image ?? '').replace('150x150', '500x500'),
    duration: Number(info.duration) || 0,
  };
}

export function decryptMediaUrl(encrypted: string): string {
  const plain = CryptoJS.DES.decrypt(
    CryptoJS.lib.CipherParams.create({ ciphertext: CryptoJS.enc.Base64.parse(encrypted) }),
    MEDIA_KEY,
    { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 },
  ).toString(CryptoJS.enc.Utf8);
  return plain.replace(/^http:/, 'https:');
}

/** The song's public page. Its address cannot be built from the ID, so it is asked for. */
export async function jiosaavnPage(trackId: string, signal?: AbortSignal): Promise<string> {
  const data = await call({ __call: 'song.getDetails', pids: trackId }, signal);
  const url: unknown = data.songs?.[0]?.perma_url;
  if (typeof url !== 'string' || !url.startsWith('https://')) throw new SourceError('jiosaavn', 'Song has no page');
  return url;
}

export const jiosaavn: MusicSource = {
  id: 'jiosaavn',

  async search(query, signal) {
    const data = await call({ __call: 'search.getResults', q: query, p: '1', n: '20' }, signal);
    if (!Array.isArray(data.results)) throw new SourceError('jiosaavn', 'Unexpected search response');
    return data.results.map(toTrack);
  },

  async stream(trackId, quality, signal) {
    const data = await call({ __call: 'song.getDetails', pids: trackId }, signal);
    const info = data.songs?.[0]?.more_info;
    if (!info?.encrypted_media_url) throw new SourceError('jiosaavn', 'Song has no audio');
    let bitrate = BITRATE[quality];
    if (bitrate === 320 && info['320kbps'] !== 'true') bitrate = 160;
    const url = decryptMediaUrl(info.encrypted_media_url).replace(/_96(?=\.(mp4|m4a))/, `_${bitrate}`);
    if (!url.startsWith('https://')) throw new SourceError('jiosaavn', 'Could not read the audio link');
    // These links carry no expiry; refresh daily to be safe.
    return { url, mimeType: 'audio/mp4', bitrate, expiresAt: Date.now() + 24 * 3600_000 };
  },
};
