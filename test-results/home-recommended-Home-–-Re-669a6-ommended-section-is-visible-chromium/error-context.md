# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home-recommended.spec.ts >> Home – Recommended section playback >> Recommended section is visible
- Location: e2e\home-recommended.spec.ts:12:7

# Error details

```
Test timeout of 120000ms exceeded while running "beforeEach" hook.
```

```
Error: locator.waitFor: Test timeout of 120000ms exceeded.
Call log:
  - waiting for getByRole('tab', { name: 'Home' }) to be visible

```

# Page snapshot

```yaml
- generic [ref=e6]:
  - generic [ref=e8]:
    - generic [ref=e9]:
      - generic [ref=e10]:
        - button "Dismiss error" [disabled] [ref=e11]:
          - img [ref=e12]
        - button "Minimize errors" [disabled] [ref=e14]:
          - img [ref=e15]
      - generic [ref=e18]:
        - button "Previous error" [disabled] [ref=e19]:
          - img [ref=e20]
        - generic [ref=e22]: 1/1
        - button "Next error" [disabled] [ref=e23]:
          - img [ref=e24]
    - generic [ref=e26]:
      - button "Reload application" [ref=e27] [cursor=pointer]:
        - img [ref=e28]
      - button "Copy error" [ref=e30] [cursor=pointer]:
        - img [ref=e31]
      - generic [ref=e36]:
        - img [ref=e37]
        - generic [ref=e39]: Expo 56.0.0
  - generic [ref=e40]:
    - generic [ref=e41]:
      - generic [ref=e43]: Server Error
      - generic [ref=e44]:
        - text: "While trying to resolve module `@radix-ui/react-menu` from file `D:\\Projects\\witkin\\node_modules\\@radix-ui\\react-dropdown-menu\\dist\\index.mjs`, the package `D:\\Projects\\witkin\\node_modules\\@radix-ui\\react-menu\\package.json` was successfully found. However, this package itself specifies a `main` module field that could not be resolved (`D:\\Projects\\witkin\\node_modules\\@radix-ui\\react-menu\\dist\\index.js`. Indeed, none of these files exist: * D:\\Projects\\witkin\\node_modules\\@radix-ui\\react-menu\\"
        - button "... See more" [ref=e45] [cursor=pointer]
    - contentinfo [ref=e48]: Build-time errors can only be dismissed by fixing the issue.
```

# Test source

```ts
  1  | import { Page } from '@playwright/test';
  2  | 
  3  | export async function waitForAppReady(page: Page) {
  4  |   // Expo's bundle is large and uses WebSockets for live reload.
  5  |   // waitUntil:'commit' avoids stalling on 'load' indefinitely.
  6  |   await page.goto('/', { waitUntil: 'commit', timeout: 90000 });
  7  |   // Wait for the tab bar to render — it's the most reliable root landmark.
> 8  |   await page.getByRole('tab', { name: 'Home' }).waitFor({ state: 'visible', timeout: 90000 });
     |                                                 ^ Error: locator.waitFor: Test timeout of 120000ms exceeded.
  9  | }
  10 | 
  11 | export async function navigateToTab(page: Page, tabLabel: 'Home' | 'Search' | 'Library' | 'Studio') {
  12 |   await page.getByRole('tab', { name: tabLabel }).click();
  13 |   await page.waitForTimeout(500);
  14 | }
  15 | 
```