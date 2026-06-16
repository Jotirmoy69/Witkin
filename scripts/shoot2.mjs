import { chromium } from '@playwright/test';

const BASE = 'http://localhost:8082';
const OUT = 'test-results';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 402, height: 896 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();

await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForTimeout(12000);

// Start a song (in-app, no reload so the zustand store survives).
await page.getByRole('button', { name: /^Play .* by / }).first().click({ timeout: 8000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: `${OUT}/skin-home-playing.png` });
console.log('shot home-playing (mini-player visible)');

// Open Now Playing via the mini-player (SPA nav, state preserved).
await page.getByRole('button', { name: 'Open now playing' }).click({ timeout: 8000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}/skin-now-playing-full.png` });
console.log('shot now-playing-full');

// Back, then open a song's ⋮ menu (dark context sheet).
await page.goBack().catch(() => {});
await page.waitForTimeout(2000);
try {
  await page.getByRole('button', { name: /^More options for / }).first().click({ timeout: 8000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/skin-song-menu.png` });
  console.log('shot song-menu');
} catch (e) {
  console.log('  menu failed:', String(e).slice(0, 120));
}

await browser.close();
console.log('done');
