/**
 * Opens the built app and checks that it draws and stays up:
 *   node desktop/smoke.js desktop/out/win-unpacked/Witkins.exe [--play]
 * `--play` also plays a song, moves to the next one while minimised, and plays a
 * download after a restart. That needs
 * YouTube, which may refuse a build server, so releases go without it.
 */

/* global __dirname */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { _electron } = require('@playwright/test');

const exe = path.resolve(process.argv[2]);
const play = process.argv.includes('--play');
const out = path.join(__dirname, 'out');
const profile = fs.mkdtempSync(path.join(out, 'smoke-'));

let running = null;

async function open() {
  const app = await _electron.launch({ executablePath: exe, args: [`--user-data-dir=${profile}`, '--disable-features=CalculateNativeWinOcclusion'] });
  running = app.process();
  const page = await app.firstWindow();
  page.setDefaultTimeout(30_000);
  // Out of the way: a window someone minimises stops drawing, and the test with it.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setPosition(-4000, 0));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // In the top bar at every size; the library folds to its covers on a build server's small screen.
  await page
    .getByLabel('Search for music')
    .waitFor()
    .catch(async (error) => {
      await page.screenshot({ path: path.join(out, 'smoke.png') }).catch(() => {});
      throw new Error([error.message, ...errors].join('\n'));
    });
  return { app, page, errors };
}

/** Plays the first song on the page, then checks that time passes. */
async function playFirst(page) {
  await page.evaluate(() => {
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.playing = this;
      return original.call(this);
    };
  });
  // Pages underneath stay drawn but hidden.
  await page.getByLabel(/^Play .+ by /).filter({ visible: true }).first().click();
  await page.waitForFunction(() => window.playing?.currentTime > 2, null, { timeout: 60_000 });
  return page.evaluate(() => window.playing.currentSrc);
}

async function checkMusic() {
  let { app, page } = await open();
  console.log('playing', await playFirst(page));

  // Near its end, and minimised: the next song must still start.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize());
  await page.evaluate(() => {
    window.first = window.playing.currentSrc;
    window.playing.currentTime = window.playing.duration - 8;
  });
  await page.waitForFunction(() => window.playing.currentSrc !== window.first && window.playing.currentTime > 2, null, {
    timeout: 60_000,
    polling: 500,
  });
  console.log('next song, minimised', await page.evaluate(() => window.playing.currentSrc));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].restore());

  // The buttons along the top must not be covered.
  await page.getByLabel('Open full view').click();
  // The page's own button; the player bar has one too.
  await page.getByLabel('Lyrics', { exact: true }).filter({ visible: true }).first().click();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(out, 'lyrics.png') });
  await app.close();

  ({ app, page } = await open());
  await page.getByLabel(/^More options for/).first().click();
  await page.getByText('Download', { exact: true }).last().click();
  await page.waitForFunction(() => localStorage.getItem('witkin-downloads')?.includes('"uri"'), null, { timeout: 60_000 });
  await app.close();

  ({ app, page } = await open());
  await page.getByText('downloaded', { exact: true }).first().click();
  const source = await playFirst(page);
  console.log('playing after a restart', source);
  if (!source.includes('/documents/downloads/')) throw new Error('The downloaded copy was not used');
  await app.close();
}

async function main() {
  const { app, page, errors } = await open();
  await page.waitForTimeout(10_000);
  await page.screenshot({ path: path.join(out, 'smoke.png') });
  const version = await app.evaluate(({ app: electron }) => electron.getVersion());
  await app.close();
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`Witkins ${version} opens`);
  if (play) await checkMusic();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    // Still open after a failed check.
    if (running?.exitCode === null) spawnSync('taskkill', ['/pid', String(running.pid), '/t', '/f']);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  });
