import { test, expect } from '@playwright/test';

test('quick page check', async ({ page }) => {
  const errors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  // Use commit so we don't wait for full load
  await page.goto('/', { waitUntil: 'commit', timeout: 90000 });
  
  // Wait max 45s for *any* tab to appear
  await page.getByRole('tab', { name: 'Home' }).waitFor({ state: 'visible', timeout: 45000 });

  const tabs = await page.getByRole('tab').allTextContents();
  console.log('TABS FOUND:', tabs);
  console.log('PAGE ERRORS:', errors);
  console.log('CONSOLE ERRORS:', consoleErrors);

  // Check home screen text
  const homeVisible = await page.getByText(/What moves you/i).isVisible().catch(() => false);
  console.log('HOME TEXT VISIBLE:', homeVisible);

  // Check body innerHTML snippet
  const bodySnippet = await page.evaluate(() => document.body.innerHTML.substring(0, 2000));
  console.log('BODY SNIPPET:', bodySnippet.replace(/\s+/g, ' '));

  expect(tabs.length).toBeGreaterThan(0);
});
