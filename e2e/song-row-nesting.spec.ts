import { test, expect } from '@playwright/test';
import { waitForAppReady, navigateToTab } from './helpers';

// Regression: opening a SongRow's ⋯ menu (and "Add to playlist") must not trip
// React's validateDOMNesting (<button> inside <button>). On react-native-web a
// Pressable with accessibilityRole="button" renders a real <button>; SongRow
// used to nest the heart + ⋯ buttons inside the row button. That fired a DOM
// error which Expo's LogBox surfaced as a red toast AND destabilized layout
// (runaway horizontal/vertical scroll). The row tap-surface and icon buttons
// are now siblings, so no nested buttons.
test.use({ viewport: { width: 360, height: 560 } });

async function docOverflow(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    return { sw: de.scrollWidth, cw: de.clientWidth, sh: de.scrollHeight, ch: de.clientHeight };
  });
}

test('⋯ menu / add-to-playlist: no DOM-nesting error, no app-level scroll', async ({ page }) => {
  await waitForAppReady(page);
  await navigateToTab(page, 'Search');

  await page.getByPlaceholder('Songs, artists, moods').fill('kisses of the sun');
  await page.waitForTimeout(3000);

  const moreBtn = page.locator('[aria-label^="More options"]').first();
  await expect(moreBtn).toBeVisible({ timeout: 15000 });
  await moreBtn.click();

  await expect(page.getByText('Add to playlist')).toBeVisible({ timeout: 5000 });
  await page.getByText('Add to playlist').click();
  await page.waitForTimeout(700);
  await expect(page.getByText('Add to playlist')).toBeVisible();

  // No Expo LogBox error toast (it appears only on a runtime/DOM error).
  const toast = await page
    .locator('#error-toast')
    .evaluate((el) => ({ text: (el.textContent || '').slice(0, 160), kids: el.childElementCount }))
    .catch(() => ({ text: '', kids: 0 }));
  expect(toast.text, 'no DOM-nesting error toast').not.toContain('cannot contain');
  expect(toast.kids, 'error toast is empty').toBe(0);

  // The document must never become scrollable.
  const o = await docOverflow(page);
  expect(o.sw, 'no horizontal doc overflow').toBeLessThanOrEqual(o.cw + 1);
  expect(o.sh, 'no vertical doc overflow').toBeLessThanOrEqual(o.ch + 1);
});
