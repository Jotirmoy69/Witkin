/**
 * The Windows app: a window around the web build of the same screens.
 * Everything the page loads comes from `app://witkins`, served below.
 */

/* global __dirname */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow, ipcMain, Menu, protocol, shell } = require('electron');

const files = require('./files');
const proxy = require('./proxy');
const signin = require('./signin');
const updater = require('./updater');

const ORIGIN = 'app://witkins';
const WEB = path.join(__dirname, 'web');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
};
const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' https: data: blob:",
  "media-src 'self' https: blob:",
  // Everything else goes through /proxy; a live connection cannot.
  "connect-src 'self' wss://jqtjfrzhkbltmmrcihfj.supabase.co",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
// A song may start without a click, such as the next one in the queue.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

/** As tall as `SHELL.top` in src/desktop/shell.ts. */
const TOP_BAR = 56;
const COLOR = /^#[0-9a-f]{6}$/i;

let window = null;

/** A page of the app, or index.html for addresses that are routes rather than files. */
function servePage(pathname) {
  const wanted = path.join(WEB, path.normalize(decodeURIComponent(pathname)));
  const inside = wanted.startsWith(WEB + path.sep) && fs.statSync(wanted, { throwIfNoEntry: false })?.isFile();
  const file = inside ? wanted : path.join(WEB, 'index.html');
  return new Response(fs.readFileSync(file), {
    headers: {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Security-Policy': POLICY,
    },
  });
}

async function handle(request) {
  try {
    const { host, pathname } = new URL(request.url);
    if (host !== 'witkins') return new Response('Not found', { status: 404 });
    if (pathname === proxy.PATH) return await proxy.serve(request);
    if (pathname.startsWith(files.PREFIX)) return files.serve(request);
    return servePage(pathname);
  } catch (error) {
    // The page sees a failed request, as it would without a connection.
    console.warn('Request failed', error.message);
    return Response.error();
  }
}

const isOurs = (event) => event.senderFrame?.url.startsWith(`${ORIGIN}/`);

function openOutside(url) {
  if (url.startsWith('https://')) void shell.openExternal(url);
}

function createWindow() {
  window = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 940,
    minHeight: 600,
    show: false,
    title: 'Witkins',
    backgroundColor: '#d9d5ce',
    // The page draws its own top bar; Windows adds its three buttons to it.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#d9d5ce', symbolColor: '#0a0a0a', height: TOP_BAR },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // Songs must keep changing while the window is minimised.
      backgroundThrottling: false,
    },
  });
  window.once('ready-to-show', () => window.show());
  window.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    if (closing) return;
    // Out of sight at once; the page saves what the account has not had yet.
    window.hide();
    window.webContents.setAudioMuted(true);
    window.webContents.send('closing');
    closing = setTimeout(finishClosing, CLOSING_MS);
  });
  window.on('closed', () => {
    window = null;
  });
  window.on('page-title-updated', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(`${ORIGIN}/`)) return;
    event.preventDefault();
    openOutside(url);
  });
  window.webContents.session.setPermissionRequestHandler((_contents, permission, answer) =>
    answer(permission === 'clipboard-sanitized-write' || permission === 'fullscreen'),
  );
  void window.loadURL(`${ORIGIN}/`);
}

/** How long a closed window may take to save. */
const CLOSING_MS = 3000;
let closing = null;
let reopen = false;
/** Installing an update or shutting down does not wait. */
let quitting = false;
app.on('before-quit', () => {
  quitting = true;
});
function finishClosing() {
  clearTimeout(closing);
  if (reopen) app.relaunch();
  window?.destroy();
}
ipcMain.on('closing-done', (event) => {
  if (closing && isOurs(event)) finishClosing();
});

ipcMain.on('version', (event) => {
  event.returnValue = app.getVersion();
});
ipcMain.on('name', (event) => {
  event.returnValue = os.hostname();
});
ipcMain.handle('sign-in', async (event, url) => {
  if (!isOurs(event)) throw new Error('Not allowed');
  const answer = await signin.signIn(url);
  // Back in front of the browser.
  if (answer.code && window) {
    if (window.isMinimized()) window.restore();
    window.focus();
  }
  return answer;
});
ipcMain.on('cancel-sign-in', (event) => {
  if (isOurs(event)) signin.cancel();
});
const UPDATING = {
  'find-update': () => updater.find(),
  'download-update': (page) => updater.download((fraction) => page.isDestroyed() || page.send('update-progress', fraction)),
  'install-update': () => updater.install(),
};
for (const [name, run] of Object.entries(UPDATING)) {
  ipcMain.handle(name, (event) => {
    if (!isOurs(event)) throw new Error('Not allowed');
    return run(event.sender);
  });
}
ipcMain.on('frame', (event, color, symbolColor) => {
  if (!window || !isOurs(event) || !COLOR.test(color) || !COLOR.test(symbolColor)) return;
  window.setTitleBarOverlay({ color, symbolColor, height: TOP_BAR });
  window.setBackgroundColor(color);
});
ipcMain.on('file', (event, operation, args) => {
  try {
    if (!isOurs(event)) throw new Error('Not allowed');
    event.returnValue = { value: files.run(operation, args) };
  } catch (error) {
    event.returnValue = { error: error.message };
  }
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!window) return;
    if (closing) {
      reopen = true;
      return;
    }
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    app.setAppUserModelId('com.jotirmoy.witkin.desktop');
    files.setRoot(path.join(app.getPath('userData'), 'files'));
    Menu.setApplicationMenu(null);
    protocol.handle('app', handle);
    createWindow();
  });
}
