/**
 * In the Windows app, sends requests to other sites through the app's own process
 * (`desktop/proxy.js`): a page may not read their answers or set a User-Agent.
 */

import { isDesktop } from '@/desktop/bridge';

const PROXY = 'app://witkins/proxy';

if (isDesktop) {
  const pageFetch = globalThis.fetch.bind(globalThis);

  globalThis.fetch = async (input, init) => {
    const request = typeof input === 'string' || input instanceof URL ? null : input;
    const url = request ? request.url : String(input);
    if (!url.startsWith('https://')) return pageFetch(input, init);

    const headers = Object.fromEntries(new Headers(init?.headers ?? request?.headers).entries());
    const response = await pageFetch(PROXY, {
      method: init?.method ?? request?.method,
      body: init?.body ?? (request?.body ? await request.arrayBuffer() : undefined),
      signal: init?.signal ?? request?.signal,
      headers: { 'x-witkins-url': url, 'x-witkins-headers': JSON.stringify(headers) },
    });
    // Callers read where a redirect ended.
    Object.defineProperty(response, 'url', { value: response.headers.get('x-witkins-url') ?? url });
    return response;
  };
}
