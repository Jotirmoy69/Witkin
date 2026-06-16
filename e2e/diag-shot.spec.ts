import { test } from '@playwright/test';
import { waitForAppReady, navigateToTab } from './helpers';

test.use({ viewport: { width: 360, height: 780 } });

test('diagnostic screenshots', async ({ page }) => {
  await waitForAppReady(page);
  await navigateToTab(page, 'Search');
  // focus the search field (placeholder is empty) — it's the only TextInput
  const input = page.locator('input').first();
  await input.click();
  await input.fill('the weeknd cry for me');
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'test-results/diag-search.png', fullPage: true });

  const moreBtn = page.locator('[aria-label^="More options"]').first();
  if (await moreBtn.count()) {
    await moreBtn.first().click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'test-results/diag-menu.png' });
  }
});
