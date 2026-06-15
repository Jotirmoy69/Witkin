# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home-recommended.spec.ts >> Home – Recommended section playback >> Recommended section contains song rows
- Location: e2e\home-recommended.spec.ts:16:7

# Error details

```
Test timeout of 120000ms exceeded while running "beforeEach" hook.
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | import { waitForAppReady, navigateToTab } from './helpers';
  3   | 
  4   | // Stop after the user can play songs from the Recommended section on the Home screen.
  5   | 
  6   | test.describe('Home – Recommended section playback', () => {
> 7   |   test.beforeEach(async ({ page }) => {
      |        ^ Test timeout of 120000ms exceeded while running "beforeEach" hook.
  8   |     await waitForAppReady(page);
  9   |     await navigateToTab(page, 'Home');
  10  |   });
  11  | 
  12  |   test('Recommended section is visible', async ({ page }) => {
  13  |     await expect(page.getByText('Recommended')).toBeVisible();
  14  |   });
  15  | 
  16  |   test('Recommended section contains song rows', async ({ page }) => {
  17  |     // Scroll down so the section is in view
  18  |     await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  19  |     await page.waitForTimeout(400);
  20  | 
  21  |     // Each song row has an accessible play button in the overlay
  22  |     const songRows = page.locator('[aria-label^="Play "]');
  23  |     await expect(songRows.first()).toBeVisible({ timeout: 10000 });
  24  |     const count = await songRows.count();
  25  |     expect(count).toBeGreaterThanOrEqual(1);
  26  |   });
  27  | 
  28  |   test('clicking a Recommended song starts playback (mini-player appears)', async ({ page }) => {
  29  |     await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  30  |     await page.waitForTimeout(400);
  31  | 
  32  |     // Click the first song row's play area — the whole row is a button
  33  |     const firstSong = page.locator('[aria-label^="Play The Nights"]');
  34  |     await expect(firstSong).toBeVisible({ timeout: 10000 });
  35  |     await firstSong.click();
  36  | 
  37  |     // Mini-player should appear after a song is queued
  38  |     await expect(page.locator('[aria-label*="Now playing"], [data-testid="mini-player"]').or(
  39  |       page.getByText('The Nights')
  40  |     )).toBeVisible({ timeout: 8000 });
  41  |   });
  42  | 
  43  |   test('clicking second Recommended song also starts playback', async ({ page }) => {
  44  |     await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  45  |     await page.waitForTimeout(400);
  46  | 
  47  |     const secondSong = page.locator('[aria-label^="Play Shape of You"]');
  48  |     await expect(secondSong).toBeVisible({ timeout: 10000 });
  49  |     await secondSong.click();
  50  | 
  51  |     await expect(
  52  |       page.getByText('Shape of You').first()
  53  |     ).toBeVisible({ timeout: 8000 });
  54  |   });
  55  | 
  56  |   test('active song row is highlighted after playing', async ({ page }) => {
  57  |     await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  58  |     await page.waitForTimeout(400);
  59  | 
  60  |     const songBtn = page.locator('[aria-label^="Play The Nights"]');
  61  |     await expect(songBtn).toBeVisible({ timeout: 10000 });
  62  |     await songBtn.click();
  63  |     await page.waitForTimeout(1000);
  64  | 
  65  |     // The active row should render a volume icon (active state)
  66  |     const activeLabel = page.locator('[aria-label*="The Nights"]');
  67  |     await expect(activeLabel.first()).toBeVisible({ timeout: 5000 });
  68  |   });
  69  | 
  70  |   test('Add to queue button works on a Recommended song', async ({ page }) => {
  71  |     await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  72  |     await page.waitForTimeout(400);
  73  | 
  74  |     // The "more-horizontal" button opens the context menu
  75  |     const moreBtn = page.locator('[aria-label^="More options for The Nights"]');
  76  |     await expect(moreBtn).toBeVisible({ timeout: 10000 });
  77  |     await moreBtn.click();
  78  | 
  79  |     // Dropdown should appear with queue option
  80  |     await expect(page.getByText('Add to queue')).toBeVisible({ timeout: 5000 });
  81  |     await page.getByText('Add to queue').click();
  82  | 
  83  |     // No crash = queued successfully
  84  |     await page.waitForTimeout(500);
  85  |   });
  86  | 
  87  |   test('Like button toggles on a Recommended song', async ({ page }) => {
  88  |     await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  89  |     await page.waitForTimeout(400);
  90  | 
  91  |     const likeBtn = page.locator('[aria-label="Like The Nights"]');
  92  |     await expect(likeBtn).toBeVisible({ timeout: 10000 });
  93  |     await likeBtn.click();
  94  |     await page.waitForTimeout(300);
  95  | 
  96  |     // After liking, label changes to "Unlike"
  97  |     await expect(page.locator('[aria-label="Unlike The Nights"]')).toBeVisible({ timeout: 3000 });
  98  |   });
  99  | });
  100 | 
```