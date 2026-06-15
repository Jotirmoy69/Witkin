import { Page } from '@playwright/test';

export async function waitForAppReady(page: Page) {
  // Expo's bundle is large and uses WebSockets for live reload.
  // waitUntil:'commit' avoids stalling on 'load' indefinitely.
  await page.goto('/', { waitUntil: 'commit', timeout: 90000 });
  // Wait for the tab bar to render — it's the most reliable root landmark.
  await page.getByRole('tab', { name: 'Home' }).waitFor({ state: 'visible', timeout: 90000 });
}

export async function navigateToTab(page: Page, tabLabel: 'Home' | 'Search' | 'Library' | 'Studio') {
  await page.getByRole('tab', { name: tabLabel }).click();
  await page.waitForTimeout(500);
}
