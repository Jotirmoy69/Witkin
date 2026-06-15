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
      - generic [ref=e43]: Resolution Error
      - generic [ref=e44]: Unable to resolve module ./icons/fingerprint-pattern.mjs
    - generic [ref=e46]:
      - banner [ref=e47]:
        - generic [ref=e49]:
          - img [ref=e51]
          - generic [ref=e53]: node_modules/lucide-react/dist/esm/lucide-react.mjs
        - button "Copy content" [ref=e54] [cursor=pointer]:
          - paragraph [ref=e55]: Open
          - img [ref=e56]
      - generic [ref=e59]:
        - generic [ref=e60]:
          - generic [ref=e62]: 9 |
          - generic [ref=e64]: import
          - generic [ref=e66]: "*"
          - generic [ref=e68]: as
          - generic [ref=e69]: index
          - generic [ref=e70]: from
          - generic [ref=e72]: "'./icons/index.mjs'"
          - generic [ref=e73]: ;
        - generic [ref=e74]:
          - generic [ref=e76]: 10 |
          - generic [ref=e78]: export
          - generic [ref=e79]: "{ index"
          - generic [ref=e80]: as
          - generic [ref=e81]: "icons }"
          - generic [ref=e82]: ;
        - generic [ref=e83]:
          - generic [ref=e84]: ">"
          - generic [ref=e85]: 11 |
          - generic [ref=e87]: export
          - generic [ref=e88]: "{"
          - generic [ref=e89]: default
          - generic [ref=e91]: as
          - generic [ref=e93]: Fingerprint
          - generic [ref=e94]: ","
          - generic [ref=e96]: default
          - generic [ref=e98]: as
          - generic [ref=e100]: FingerprintIcon
          - generic [ref=e101]: ","
          - generic [ref=e103]: default
          - generic [ref=e105]: as
          - generic [ref=e107]: FingerprintPattern
          - generic [ref=e108]: ","
          - generic [ref=e110]: default
          - generic [ref=e112]: as
          - generic [ref=e114]: FingerprintPatternIcon
          - generic [ref=e115]: ","
          - generic [ref=e117]: default
          - generic [ref=e119]: as
          - generic [ref=e121]: LucideFingerprint
          - generic [ref=e122]: ","
          - generic [ref=e124]: default
          - generic [ref=e126]: as
          - generic [ref=e128]: LucideFingerprintPattern
          - generic [ref=e129]: "}"
          - generic [ref=e130]: from
          - generic [ref=e132]: "'./icons/fingerprint-pattern.mjs'"
          - generic [ref=e133]: ;
        - generic [ref=e134]:
          - generic [ref=e136]: "|"
          - generic [ref=e138]: ^
        - generic [ref=e139]:
          - generic [ref=e141]: 12 |
          - generic [ref=e143]: export
          - generic [ref=e144]: "{"
          - generic [ref=e145]: default
          - generic [ref=e147]: as
          - generic [ref=e149]: AlarmCheck
          - generic [ref=e150]: ","
          - generic [ref=e152]: default
          - generic [ref=e154]: as
          - generic [ref=e156]: AlarmCheckIcon
          - generic [ref=e157]: ","
          - generic [ref=e159]: default
          - generic [ref=e161]: as
          - generic [ref=e163]: AlarmClockCheck
          - generic [ref=e164]: ","
          - generic [ref=e166]: default
          - generic [ref=e168]: as
          - generic [ref=e170]: AlarmClockCheckIcon
          - generic [ref=e171]: ","
          - generic [ref=e173]: default
          - generic [ref=e175]: as
          - generic [ref=e177]: LucideAlarmCheck
          - generic [ref=e178]: ","
          - generic [ref=e180]: default
          - generic [ref=e182]: as
          - generic [ref=e184]: LucideAlarmClockCheck
          - generic [ref=e185]: "}"
          - generic [ref=e186]: from
          - generic [ref=e188]: "'./icons/alarm-clock-check.mjs'"
          - generic [ref=e189]: ;
        - generic [ref=e190]:
          - generic [ref=e192]: 13 |
          - generic [ref=e194]: export
          - generic [ref=e195]: "{"
          - generic [ref=e196]: default
          - generic [ref=e198]: as
          - generic [ref=e200]: AlarmClockMinus
          - generic [ref=e201]: ","
          - generic [ref=e203]: default
          - generic [ref=e205]: as
          - generic [ref=e207]: AlarmClockMinusIcon
          - generic [ref=e208]: ","
          - generic [ref=e210]: default
          - generic [ref=e212]: as
          - generic [ref=e214]: AlarmMinus
          - generic [ref=e215]: ","
          - generic [ref=e217]: default
          - generic [ref=e219]: as
          - generic [ref=e221]: AlarmMinusIcon
          - generic [ref=e222]: ","
          - generic [ref=e224]: default
          - generic [ref=e226]: as
          - generic [ref=e228]: LucideAlarmClockMinus
          - generic [ref=e229]: ","
          - generic [ref=e231]: default
          - generic [ref=e233]: as
          - generic [ref=e235]: LucideAlarmMinus
          - generic [ref=e236]: "}"
          - generic [ref=e237]: from
          - generic [ref=e239]: "'./icons/alarm-clock-minus.mjs'"
          - generic [ref=e240]: ;
        - generic [ref=e241]:
          - generic [ref=e243]: 14 |
          - generic [ref=e245]: export
          - generic [ref=e246]: "{"
          - generic [ref=e247]: default
          - generic [ref=e249]: as
          - generic [ref=e251]: AlarmClockPlus
          - generic [ref=e252]: ","
          - generic [ref=e254]: default
          - generic [ref=e256]: as
          - generic [ref=e258]: AlarmClockPlusIcon
          - generic [ref=e259]: ","
          - generic [ref=e261]: default
          - generic [ref=e263]: as
          - generic [ref=e265]: AlarmPlus
          - generic [ref=e266]: ","
          - generic [ref=e268]: default
          - generic [ref=e270]: as
          - generic [ref=e272]: AlarmPlusIcon
          - generic [ref=e273]: ","
          - generic [ref=e275]: default
          - generic [ref=e277]: as
          - generic [ref=e279]: LucideAlarmClockPlus
          - generic [ref=e280]: ","
          - generic [ref=e282]: default
          - generic [ref=e284]: as
          - generic [ref=e286]: LucideAlarmPlus
          - generic [ref=e287]: "}"
          - generic [ref=e288]: from
          - generic [ref=e290]: "'./icons/alarm-clock-plus.mjs'"
          - generic [ref=e291]: ;
    - contentinfo [ref=e293]: Build-time errors can only be dismissed by fixing the issue.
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