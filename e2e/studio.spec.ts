import { test, expect } from '@playwright/test';
import { waitForAppReady, navigateToTab } from './helpers';

test.describe('Studio screen', () => {
  test.beforeEach(async ({ page }) => {
    await waitForAppReady(page);
    await navigateToTab(page, 'Studio');
  });

  test('renders "Feature studio" eyebrow', async ({ page }) => {
    await expect(page.getByText('Feature studio')).toBeVisible();
  });

  test('renders "Edit your profile" section', async ({ page }) => {
    await expect(page.getByText('Edit your profile')).toBeVisible();
  });

  test('"Save profile" button is present', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Save profile' })).toBeVisible();
  });

  test('"Open Search" button navigates to Search tab', async ({ page }) => {
    await page.getByRole('button', { name: 'Open Search' }).click();
    await expect(page.getByText('Find your sound.')).toBeVisible();
  });

  test('"Create Radio" button works without crash', async ({ page }) => {
    await page.getByRole('button', { name: 'Create Radio' }).click();
    await page.waitForTimeout(600);
  });

  test('playback speed section is visible after scrolling', async ({ page }) => {
    await page.evaluate(() => window.scrollBy(0, 700));
    await page.waitForTimeout(400);
    await expect(page.getByText('Playback speed')).toBeVisible();
  });

  test('playback speed chips render with correct labels', async ({ page }) => {
    await page.evaluate(() => window.scrollBy(0, 700));
    await page.waitForTimeout(400);
    for (const label of ['0.75x', '1x', '1.25x', '1.5x']) {
      await expect(page.getByText(label)).toBeVisible();
    }
  });

  test('lyrics section renders after scrolling', async ({ page }) => {
    await page.evaluate(() => window.scrollBy(0, 2400));
    await page.waitForTimeout(400);
    await expect(page.getByText('Synced lyrics and auto-generated queues')).toBeVisible();
  });

  test('stats and notifications section renders after scrolling', async ({ page }) => {
    await page.evaluate(() => window.scrollBy(0, 3800));
    await page.waitForTimeout(400);
    await expect(page.getByText('Listening stats and alerts')).toBeVisible();
  });
});
