/**
 * The app's own files: cached and downloaded songs, kept in its data folder.
 * The page reaches them only through these calls, and never outside that folder.
 */

const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');

const PREFIX = '/files/';
let root = '';

const setRoot = (folder) => {
  root = path.resolve(folder);
};

/** The path on disk of `app://witkins/files/...`, or an error if it leads elsewhere. */
function locate(uri) {
  const { pathname } = new URL(uri);
  if (!pathname.startsWith(PREFIX)) throw new Error('Not an app file');
  const full = path.resolve(root, decodeURIComponent(pathname.slice(PREFIX.length)));
  if (!full.startsWith(root + path.sep)) throw new Error('Outside the app folder');
  return full;
}

const sizeOf = (file) => {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  return stat?.isFile() ? stat.size : null;
};

const operations = {
  fileSize: (uri) => sizeOf(locate(uri)),
  isFolder: (uri) => !!fs.statSync(locate(uri), { throwIfNoEntry: false })?.isDirectory(),
  makeFolder: (uri) => void fs.mkdirSync(locate(uri), { recursive: true }),
  empty: (uri) => fs.writeFileSync(locate(uri), ''),
  append: (uri, bytes) => fs.appendFileSync(locate(uri), bytes),
  remove: (uri) => fs.rmSync(locate(uri), { recursive: true }),
  move: (from, to) => fs.renameSync(locate(from), locate(to)),
  copy: (from, to) => fs.copyFileSync(locate(from), locate(to)),
};

function run(operation, args) {
  if (!Object.hasOwn(operations, operation)) throw new Error('Unknown file operation');
  return operations[operation](...args);
}

/** Serves a song to the player, which asks for parts of it when seeking. */
function serve(request) {
  const file = locate(request.url);
  const size = sizeOf(file);
  if (size === null) return new Response('Not found', { status: 404 });

  const headers = { 'Content-Type': file.endsWith('.m4a') ? 'audio/mp4' : 'application/octet-stream', 'Accept-Ranges': 'bytes' };
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (range && start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  headers['Content-Length'] = String(end - start + 1);
  if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  const body = size ? Readable.toWeb(fs.createReadStream(file, { start, end })) : null;
  return new Response(body, { status: range ? 206 : 200, headers });
}

module.exports = { PREFIX, setRoot, run, serve };
