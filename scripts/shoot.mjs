import { chromium } from '@playwright/test';

const BASE = 'http://localhost:8082';
const OUT = 'test-results';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 402, height: 896 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();

page.on('console', (m) => {
  if (m.type() === 'error') console.log('  [console.error]', m.text().slice(0, 200));
});

async function go(path, name, settle = 4000) {
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 120000 });
  // First navigation triggers the Metro web bundle — give it room.
  await page.waitForTimeout(settle);
  await page.screenshot({ path: `${OUT}/skin-${name}.png`, fullPage: false });
  console.log(`shot ${name} @ ${path}`);
}

// Home first (also warms the bundle) — extra long settle for the initial compile.
await go('/', 'home', 20000);
await go('/search', 'search', 4000);
await go('/library', 'library', 5000);
await go('/studio', 'studio', 4000);

// Start a song so Now Playing + mini-player have content.
try {
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  // Tap the first "History" song row (Play <title> by <artist> button).
  const playBtn = page.getByRole('button', { name: /^Play .* by / }).first();
  await playBtn.click({ timeout: 8000 });
  await page.waitForTimeout(1500);
} catch (e) {
  console.log('  could not start a song:', String(e).slice(0, 120));
}

await go('/now-playing', 'now-playing', 4000);
await go('/queue', 'queue', 3000);

await browser.close();
console.log('done');
