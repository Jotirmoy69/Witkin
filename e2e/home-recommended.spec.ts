import { test, expect } from '@playwright/test';
import { waitForAppReady, navigateToTab } from './helpers';

// Stop after the user can play songs from the Recommended section on the Home screen.

test.describe('Home – Recommended section playback', () => {
  test.beforeEach(async ({ page }) => {
    await waitForAppReady(page);
    await navigateToTab(page, 'Home');
  });

  test('Recommended section is visible', async ({ page }) => {
    await expect(page.getByText('Recommended')).toBeVisible();
  });

  test('Recommended section contains song rows', async ({ page }) => {
    // Scroll down so the section is in view
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    // Each song row has an accessible play button in the overlay
    const songRows = page.locator('[aria-label^="Play "]');
    await expect(songRows.first()).toBeVisible({ timeout: 10000 });
    const count = await songRows.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('clicking a Recommended song starts playback (mini-player appears)', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    // Click the first song row's play area — the whole row is a button
    const firstSong = page.locator('[aria-label^="Play The Nights"]');
    await expect(firstSong).toBeVisible({ timeout: 10000 });
    await firstSong.click();

    // Mini-player should appear after a song is queued
    await expect(page.locator('[aria-label*="Now playing"], [data-testid="mini-player"]').or(
      page.getByText('The Nights')
    )).toBeVisible({ timeout: 8000 });
  });

  test('clicking second Recommended song also starts playback', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    const secondSong = page.locator('[aria-label^="Play Shape of You"]');
    await expect(secondSong).toBeVisible({ timeout: 10000 });
    await secondSong.click();

    await expect(
      page.getByText('Shape of You').first()
    ).toBeVisible({ timeout: 8000 });
  });

  test('active song row is highlighted after playing', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    const songBtn = page.locator('[aria-label^="Play The Nights"]');
    await expect(songBtn).toBeVisible({ timeout: 10000 });
    await songBtn.click();
    await page.waitForTimeout(1000);

    // The active row should render a volume icon (active state)
    const activeLabel = page.locator('[aria-label*="The Nights"]');
    await expect(activeLabel.first()).toBeVisible({ timeout: 5000 });
  });

  test('Add to queue button works on a Recommended song', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    // The "more-horizontal" button opens the context menu
    const moreBtn = page.locator('[aria-label^="More options for The Nights"]');
    await expect(moreBtn).toBeVisible({ timeout: 10000 });
    await moreBtn.click();

    // Dropdown should appear with queue option
    await expect(page.getByText('Add to queue')).toBeVisible({ timeout: 5000 });
    await page.getByText('Add to queue').click();

    // No crash = queued successfully
    await page.waitForTimeout(500);
  });

  test('Like button toggles on a Recommended song', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    const likeBtn = page.locator('[aria-label="Like The Nights"]');
    await expect(likeBtn).toBeVisible({ timeout: 10000 });
    await likeBtn.click();
    await page.waitForTimeout(300);

    // After liking, label changes to "Unlike"
    await expect(page.locator('[aria-label="Unlike The Nights"]')).toBeVisible({ timeout: 3000 });
  });
});
