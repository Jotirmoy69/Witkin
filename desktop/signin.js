/**
 * Signing in with Google. Google refuses to run inside an app's window, so the
 * listener's own browser opens, and comes back to a page this process serves on
 * this computer only. The code it brings is worthless without the page's secret.
 */

const http = require('node:http');
const { shell } = require('electron');

/** The return address must be allowed in Supabase, so the port is fixed. */
const PORT = 47831;
const PATH = '/signed-in';
const WAIT_MS = 5 * 60 * 1000;

const page = (title, text) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Witkins</title>
<body style="margin:0;height:100vh;display:grid;place-content:center;text-align:center;font:17px system-ui;background:#ebe7e4;color:#141414">
<h1 style="margin:0 0 8px">${title}</h1><p style="margin:0;color:#5b5450">${text}</p></body></html>`;

/** Ends the sign-in that is waiting, if there is one. */
let finish = () => {};

/** The code Google's answer brought, or null when it was given up. */
function signIn(address) {
  const url = new URL(address);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co')) throw new Error('Not a sign-in address');
  finish({ code: null });

  return new Promise((resolve) => {
    const server = http.createServer((request, response) => {
      const back = new URL(request.url, `http://127.0.0.1:${PORT}`);
      const code = back.searchParams.get('code');
      const error = back.searchParams.get('error_description') ?? back.searchParams.get('error');
      if (request.method !== 'GET' || back.pathname !== PATH || (!code && !error)) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' });
      response.end(code ? page('You are signed in', 'You can close this page and go back to Witkins.') : page('That did not work', 'Go back to Witkins and try again.'));
      done(code ? { code } : { error });
    });
    const timer = setTimeout(() => done({ code: null }), WAIT_MS);
    const done = (answer) => {
      clearTimeout(timer);
      server.close();
      if (finish === done) finish = () => {};
      resolve(answer);
    };
    finish = done;
    server.on('error', (error) => done({ error: error.message }));
    server.listen(PORT, '127.0.0.1', () => void shell.openExternal(url.href));
  });
}

module.exports = { signIn, cancel: () => finish({ code: null }) };
