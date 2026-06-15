import { test, expect } from '@playwright/test';
import { waitForAppReady, navigateToTab } from './helpers';

test.describe('Search screen', () => {
  test.beforeEach(async ({ page }) => {
    await waitForAppReady(page);
    await navigateToTab(page, 'Search');
  });

  test('renders Search heading', async ({ page }) => {
    await expect(page.getByText('Search').first()).toBeVisible();
  });

  test('search input is present', async ({ page }) => {
    const input = page.getByLabel('Search for music');
    await expect(input).toBeVisible();
  });

  test('shows idle empty state when query is empty', async ({ page }) => {
    await expect(page.getByText('Find your sound.')).toBeVisible();
  });

  test('typing a query updates the input', async ({ page }) => {
    const input = page.getByLabel('Search for music');
    await input.fill('The Beatles');
    await expect(input).toHaveValue('The Beatles');
  });

  test('trending section is rendered', async ({ page }) => {
    await expect(page.getByText('Trending')).toBeVisible();
  });

  test('clear button appears when query is non-empty', async ({ page }) => {
    const input = page.getByLabel('Search for music');
    await input.fill('lo-fi');
    await expect(page.getByRole('button', { name: 'Clear search' })).toBeVisible();
  });

  test('clear button resets input to empty', async ({ page }) => {
    const input = page.getByLabel('Search for music');
    await input.fill('lo-fi');
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(input).toHaveValue('');
  });

  test('"Clear history" button is present', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Clear history' })).toBeVisible();
  });
});
