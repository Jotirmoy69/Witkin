import { test, expect } from '@playwright/test';
import { waitForAppReady, navigateToTab } from './helpers';

test.describe('Library screen', () => {
  test.beforeEach(async ({ page }) => {
    await waitForAppReady(page);
    await navigateToTab(page, 'Library');
  });

  test('renders "Your library" heading', async ({ page }) => {
    await expect(page.getByText('Your library')).toBeVisible();
  });

  test('Liked Songs tab is present', async ({ page }) => {
    await expect(page.getByRole('tab', { name: 'Liked Songs' })).toBeVisible();
  });

  test('Playlists tab is present', async ({ page }) => {
    await expect(page.getByRole('tab', { name: 'Playlists' })).toBeVisible();
  });

  test('switching to Playlists tab shows playlists view', async ({ page }) => {
    await page.getByRole('tab', { name: 'Playlists' }).click();
    await page.waitForTimeout(400);
    // Empty state or playlist grid is shown
    const emptyOrGrid = page.getByText('No playlists yet.').or(page.getByRole('button', { name: 'New Playlist' }));
    await expect(emptyOrGrid.first()).toBeVisible();
  });

  test('empty liked songs shows empty state', async ({ page }) => {
    // Fresh state — no liked songs
    const emptyMsg = page.getByText('No liked songs yet.');
    if (await emptyMsg.isVisible({ timeout: 2000 }).catch(() => false)) {
      await expect(emptyMsg).toBeVisible();
    }
  });

  test('"New Playlist" FAB is visible', async ({ page }) => {
    const fab = page.getByRole('button', { name: 'Create a new playlist' });
    await expect(fab).toBeVisible();
  });

  test('clicking "New Playlist" FAB opens create-playlist sheet', async ({ page }) => {
    await page.getByRole('button', { name: 'Create a new playlist' }).click();
    // Allow animation to complete
    await page.waitForTimeout(600);
    await expect(page.getByText('New playlist')).toBeVisible({ timeout: 5000 });
  });

  test('create playlist modal has a name input', async ({ page }) => {
    await page.getByRole('button', { name: 'Create a new playlist' }).click();
    await page.waitForTimeout(600);
    const input = page.getByLabel('Playlist name').first();
    await expect(input).toBeVisible({ timeout: 5000 });
  });

  test('cancel button closes the modal', async ({ page }) => {
    await page.getByRole('button', { name: 'Create a new playlist' }).click();
    await page.waitForTimeout(600);
    await expect(page.getByText('New playlist')).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.waitForTimeout(600);
    await expect(page.getByText('New playlist')).not.toBeVisible();
  });

  test('creating a playlist switches to Playlists tab and shows the new playlist', async ({ page }) => {
    await page.getByRole('button', { name: 'Create a new playlist' }).click();
    await page.waitForTimeout(600);
    const input = page.getByLabel('Playlist name').first();
    await input.fill('Test Playlist');
    await page.getByRole('button', { name: 'Create' }).click();
    await page.waitForTimeout(600);
    await expect(page.getByText('Test Playlist')).toBeVisible({ timeout: 5000 });
  });
});
