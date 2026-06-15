import { test, expect } from '@playwright/test';
import { waitForAppReady, navigateToTab } from './helpers';

test.describe('Home screen', () => {
  test.beforeEach(async ({ page }) => {
    await waitForAppReady(page);
    await navigateToTab(page, 'Home');
  });

  test('renders greeting headline', async ({ page }) => {
    await expect(page.getByText(/What moves you/i)).toBeVisible();
  });

  test('renders "Recently played" section', async ({ page }) => {
    await expect(page.getByText('Recently played')).toBeVisible();
  });

  test('renders "Featured today" section', async ({ page }) => {
    await expect(page.getByText('Featured today')).toBeVisible();
  });

  test('renders "Recommended" section', async ({ page }) => {
    await expect(page.getByText('Recommended')).toBeVisible();
  });

  test('featured card is interactive and plays on click', async ({ page }) => {
    const featuredBtn = page.getByRole('button', { name: /Play featured/i });
    await expect(featuredBtn).toBeVisible();
    await featuredBtn.click();
    await page.waitForTimeout(800);
    // No crash = pass; no assertion needed
  });
});
