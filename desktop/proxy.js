/**
 * Sends the page's requests to music services. A page may not read other sites or
 * set headers such as User-Agent, which the phone app does; this process may.
 */

const { net } = require('electron');

const PATH = '/proxy';
/** Describe the body as it was sent; ours is already unpacked. */
const DROPPED = ['content-encoding', 'content-length', 'transfer-encoding', 'set-cookie'];

async function serve(request) {
  const target = new URL(request.headers.get('x-witkins-url') ?? '');
  if (target.protocol !== 'https:') return new Response('Only https', { status: 400 });

  const response = await net.fetch(target.href, {
    method: request.method,
    headers: JSON.parse(request.headers.get('x-witkins-headers') ?? '{}'),
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
    credentials: 'omit',
    cache: 'no-store',
    signal: request.signal,
  });
  const headers = new Headers(response.headers);
  const length = headers.get('content-length');
  const packed = headers.has('content-encoding');
  DROPPED.forEach((name) => headers.delete(name));
  if (length && !packed) headers.set('content-length', length);
  headers.set('x-witkins-url', response.url);
  const empty = request.method === 'HEAD' || [204, 205, 304].includes(response.status);
  return new Response(empty ? null : response.body, { status: response.status, headers });
}

module.exports = { PATH, serve };
