# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: diag-shot.spec.ts >> diagnostic screenshots
- Location: e2e\diag-shot.spec.ts:6:5

# Error details

```
TimeoutError: locator.click: Timeout 20000ms exceeded.
Call log:
  - waiting for locator('[aria-label^="More options"]').first().first()
    - locator resolved to <button tabindex="0" role="button" type="button" aria-label="More options for lofi hip hop radio" class="css-view-g5y9jx r-cursor-1loqt21 r-touchAction-1otgn73">…</button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="css-view-g5y9jx">…</div> from <div class="css-view-g5y9jx r-bottom-1p0dtai r-left-1d2f490 r-position-u8s1d r-right-zchlnj r-top-ipm5af">…</div> subtree intercepts pointer events
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="css-view-g5y9jx">…</div> from <div class="css-view-g5y9jx r-bottom-1p0dtai r-left-1d2f490 r-position-u8s1d r-right-zchlnj r-top-ipm5af">…</div> subtree intercepts pointer events
    - retrying click action
      - waiting 100ms
    38 × waiting for element to be visible, enabled and stable
       - element is visible, enabled and stable
       - scrolling into view if needed
       - done scrolling
       - <div class="css-view-g5y9jx">…</div> from <div class="css-view-g5y9jx r-bottom-1p0dtai r-left-1d2f490 r-position-u8s1d r-right-zchlnj r-top-ipm5af">…</div> subtree intercepts pointer events
     - retrying click action
       - waiting 500ms

```

# Page snapshot

```yaml
- generic [ref=e6]:
  - generic [ref=e13]:
    - generic [ref=e19]:
      - generic [ref=e20]:
        - img [ref=e21]:
          - generic [ref=e22]: WL
        - generic [ref=e23]:
          - generic [ref=e24]:
            - generic [ref=e25]:
              - generic [ref=e26]: Time Spent Listening
              - img [ref=e27]
            - generic [ref=e30]:
              - generic [ref=e31]:
                - generic [ref=e32]: "0"
                - generic [ref=e33]: M
              - generic [ref=e35]:
                - generic [ref=e36]: "0"
                - generic [ref=e37]: S
          - generic [ref=e38]:
            - button [ref=e39] [cursor=pointer]:
              - img [ref=e41]
            - generic [ref=e50]:
              - generic [ref=e51]: Lofi Girl
              - button [ref=e52] [cursor=pointer]:
                - img [ref=e53]
        - generic [ref=e57]: History
      - generic [ref=e58]:
        - button [ref=e59] [cursor=pointer]:
          - img [ref=e61]
          - generic [ref=e70]:
            - generic [ref=e71]: lofi hip hop radio
            - generic [ref=e72]: Lofi Girl
        - generic [ref=e73]: 0:00
        - button [ref=e74] [cursor=pointer]:
          - img [ref=e75]
      - generic [ref=e79]:
        - button [ref=e80] [cursor=pointer]:
          - img [ref=e82]
          - generic [ref=e91]:
            - generic [ref=e92]: Chillhop Essentials
            - generic [ref=e93]: Chillhop Music
        - generic [ref=e94]: 0:00
        - button [ref=e95] [cursor=pointer]:
          - img [ref=e96]
      - generic [ref=e100]:
        - button [ref=e101] [cursor=pointer]:
          - img [ref=e103]
          - generic [ref=e112]:
            - generic [ref=e113]: Weightless
            - generic [ref=e114]: Marconi Union
        - generic [ref=e115]: 8:08
        - button [ref=e116] [cursor=pointer]:
          - img [ref=e117]
      - generic [ref=e121]:
        - button [ref=e122] [cursor=pointer]:
          - img [ref=e124]
          - generic [ref=e133]:
            - generic [ref=e134]: Daylight
            - generic [ref=e135]: David Kushner
        - generic [ref=e136]: 3:32
        - button [ref=e137] [cursor=pointer]:
          - img [ref=e138]
      - generic [ref=e142]:
        - button [ref=e143] [cursor=pointer]:
          - img [ref=e145]
          - generic [ref=e154]:
            - generic [ref=e155]: Snowman
            - generic [ref=e156]: Sia
        - generic [ref=e157]: 4:23
        - button [ref=e158] [cursor=pointer]:
          - img [ref=e159]
      - generic [ref=e163]:
        - button [ref=e164] [cursor=pointer]:
          - img [ref=e166]
          - generic [ref=e175]:
            - generic [ref=e176]: Sunflower
            - generic [ref=e177]: Post Malone, Swae Lee
        - generic [ref=e178]: 2:38
        - button [ref=e179] [cursor=pointer]:
          - img [ref=e180]
    - generic [ref=e188]:
      - generic [ref=e189]:
        - generic [ref=e190]: Search
        - generic [ref=e191]:
          - img [ref=e192]
          - textbox [active] [ref=e195]: the weeknd cry for me
          - button "Clear" [ref=e196] [cursor=pointer]:
            - img [ref=e197]
      - generic [ref=e200]:
        - img [ref=e201]
        - generic [ref=e203]: Connection problem
        - generic [ref=e204]: YouTube returned an unexpected error (400).
  - generic [ref=e206]:
    - tab "Home" [ref=e207] [cursor=pointer]:
      - img [ref=e209]
    - tab "Search" [ref=e212] [cursor=pointer]:
      - img [ref=e214]
    - generic [ref=e218]: 00:00 - 00:00
    - tab "Your Library" [ref=e219] [cursor=pointer]:
      - img [ref=e221]
    - tab "Profile" [ref=e223] [cursor=pointer]:
      - img [ref=e225]
```

# Test source

```ts
  1  | import { test } from '@playwright/test';
  2  | import { waitForAppReady, navigateToTab } from './helpers';
  3  | 
  4  | test.use({ viewport: { width: 360, height: 780 } });
  5  | 
  6  | test('diagnostic screenshots', async ({ page }) => {
  7  |   await waitForAppReady(page);
  8  |   await navigateToTab(page, 'Search');
  9  |   // focus the search field (placeholder is empty) — it's the only TextInput
  10 |   const input = page.locator('input').first();
  11 |   await input.click();
  12 |   await input.fill('the weeknd cry for me');
  13 |   await page.waitForTimeout(5000);
  14 |   await page.screenshot({ path: 'test-results/diag-search.png', fullPage: true });
  15 | 
  16 |   const moreBtn = page.locator('[aria-label^="More options"]').first();
  17 |   if (await moreBtn.count()) {
> 18 |     await moreBtn.first().click();
     |                           ^ TimeoutError: locator.click: Timeout 20000ms exceeded.
  19 |     await page.waitForTimeout(1000);
  20 |     await page.screenshot({ path: 'test-results/diag-menu.png' });
  21 |   }
  22 | });
  23 | 
```