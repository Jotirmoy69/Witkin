import { test, expect } from '@playwright/test';
import { waitForAppReady } from './helpers';

test.describe('Tab navigation', () => {
  test.beforeEach(async ({ page }) => {
    await waitForAppReady(page);
  });

  test('all four tabs are present', async ({ page }) => {
    await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Search' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Library' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Studio' })).toBeVisible();
  });

  test('Home tab shows home screen content by default', async ({ page }) => {
    await expect(page.getByText(/What moves you/i)).toBeVisible();
  });

  test('navigating to Search tab shows search UI', async ({ page }) => {
    await page.getByRole('tab', { name: 'Search' }).click();
    await expect(page.getByText('Find your sound.')).toBeVisible();
  });

  test('navigating to Library tab shows library UI', async ({ page }) => {
    await page.getByRole('tab', { name: 'Library' }).click();
    await expect(page.getByText('Your library')).toBeVisible();
  });

  test('navigating to Studio tab shows studio UI', async ({ page }) => {
    await page.getByRole('tab', { name: 'Studio' }).click();
    await expect(page.getByText('Feature studio')).toBeVisible();
  });

  test('navigating back to Home tab works', async ({ page }) => {
    await page.getByRole('tab', { name: 'Search' }).click();
    await page.waitForTimeout(300);
    await page.getByRole('tab', { name: 'Home' }).click();
    await expect(page.getByText(/What moves you/i)).toBeVisible();
  });

  test('no JavaScript errors on initial load', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.waitForTimeout(2000);
    expect(errors).toHaveLength(0);
  });
});
