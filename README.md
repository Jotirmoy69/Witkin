<div align="center">

<img src="desktop/icon.png" alt="" width="104">

# Witkins

**Your music. Beautifully simple.**

A free music player for Android, Windows and iPhone, in off-white and ink.<br>
Apple-like motion, a Dynamic Island, and no ads.

[![Latest release](https://img.shields.io/github/v/release/Jotirmoy69/Witkin?display_name=release&label=latest&color=141414)](https://github.com/Jotirmoy69/Witkin/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/Jotirmoy69/Witkin/release.yml?branch=main&label=build)](https://github.com/Jotirmoy69/Witkin/actions/workflows/release.yml)
[![Downloads](https://img.shields.io/github/downloads/Jotirmoy69/Witkin/total?color=141414)](https://github.com/Jotirmoy69/Witkin/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-141414)](LICENSE)

[**Download**](https://github.com/Jotirmoy69/Witkin/releases/latest) · [Features](#features) · [Install](#install) · [Development](#development)

<img src="docs/screenshots/desktop.png" alt="Witkins on Windows: the library, search suggestions over Home, and the queue" width="100%">

</div>

## Download

| Platform | File in the [latest release](https://github.com/Jotirmoy69/Witkin/releases/latest) | Updates |
| --- | --- | --- |
| **Android** | `witkin-<number>.apk` | Inside the app |
| **Windows** 10 and 11, 64-bit | `witkin-<number>.exe` | By itself |
| **iPhone** | `witkin-<number>.ipa`, [needs sideloading](#iphone) | Through SideStore or AltStore |

The iPhone and Windows files join a release a little after the Android one.

## Features

<img src="docs/screenshots/hero.png" alt="Witkins on a phone: library, now playing and a playlist" width="100%">

**Listening**
- Background playback with system media controls
- A queue you reorder by holding a song and dragging it, with *Play Next* and autoplay
- Time-synced lyrics; on Windows they can fill the window in the colours of the cover
- Sleep timer, by minutes or by songs
- Playback speed and streaming quality, and an equalizer on Android

**Finding music**
- Songs, artists and albums, with suggestions as you type on Windows
- Trending songs, charts, moods, genres and ready-made mixes
- Any YouTube link, played as audio

**Your library**
- Playlists with their own pictures, pinning and share links
- Downloads for listening offline
- Import of public Spotify and YouTube playlists
- Smart Shuffle, liked songs, followed artists, history and listening stats

**Together, and everywhere**
- **Jam:** you and your friends hear the same queue
- **One account:** sign in with Google and your playlists, likes and history follow you
- **Your devices:** see what plays on your phone or PC, control it, or move it over

**The feel**
- A Dynamic Island for downloads, messages and tips
- On tablets, the same layout as the Windows app: your library, the page and the queue side by side
- Light and dark mode
- Springs, haptics and reduced-motion support throughout

<img src="docs/screenshots/more.png" alt="Sign in, listening stats and settings" width="100%">

### What works where

| | Android | Windows | iPhone |
| --- | :---: | :---: | :---: |
| Search, playback, queue, lyrics, downloads | ✓ | ✓ | ✓ |
| Google sign-in, sync and your devices | ✓ | ✓ | New, not tried on a real iPhone |
| Jam | ✓ | Not tested yet | Not tested yet |
| Equalizer, and files already on the device | ✓ | – | – |

## Install

### Android

Open the `.apk` on the phone. Android may ask you to allow installs from your
browser or file manager.

### Windows

Open the `.exe`. The installer is not signed, so Windows may warn about it: choose
*More info*, then *Run anyway*. New versions download in the background and go in
when you close the app.

### iPhone

The `.ipa` is unsigned. Install it with [SideStore](https://sidestore.io),
[AltStore](https://altstore.io) or [Sideloadly](https://sideloadly.io), which sign it
with your own Apple ID. With a free Apple ID the app must be refreshed every 7 days.
Don't delete it first, or its downloads and playlists go with it.

For updates inside SideStore or AltStore, add this source once:

```
https://raw.githubusercontent.com/Jotirmoy69/Witkin/altstore/apps.json
```

## Development

Built with Expo SDK 56, React Native 0.85, Expo Router, Zustand, Reanimated 4 and
`@rntp/player`. It has native modules, so it needs a development build rather than
Expo Go.

```bash
npm install            # also applies the patches in patches/
npm run android        # build and run on a device or emulator
npm start              # start the dev server for an installed build
```

<details>
<summary><b>The Windows app</b></summary>

The same screens, built for the web, inside Electron:

```bash
cd desktop
npm install
npm run web            # build the screens
npm start              # open the app
npm run dist           # build out/witkin-setup.exe
node smoke.js out/win-unpacked/Witkins.exe --play   # test the built app
```

</details>

<details>
<summary><b>Checks</b></summary>

```bash
npx tsc --noEmit       # typecheck
npm run lint
npm run test:sources   # tries real searches and downloads; needs a network
```

</details>

<details>
<summary><b>Project layout</b></summary>

```
src/
  app/          routes (Expo Router)
  screens/      one file per screen
  components/   player, layout, desktop and shared UI
  sources/      YouTube Music, JioSaavn and playlist import
  player/       playback engine and listening tracker
  store/        Zustand stores, saved on the device
  desktop/      what the Windows app's own process offers the screens
  design/       colours, type, spacing and motion
desktop/        the Windows app: window, files, sign-in and updates
modules/        native Android modules: audio output, camera cutout, equalizer
patches/        fixes applied to @rntp/player
supabase/       database migrations for accounts, sync and Jam
```

</details>

<details>
<summary><b>Releases</b></summary>

Every push to `main` that changes more than Markdown publishes a release:

| Step | Workflow |
| --- | --- |
| Signed APK, and the release itself | `release.yml` |
| Unsigned IPA, and the SideStore and AltStore source on the `altstore` branch | `ios.yml` |
| Windows installer, and the `latest.yml` its updater reads | `windows.yml` |

The last two run after the APK, and neither holds the other back. Push to a branch
named `ios/...` or `windows/...` to try one without releasing.

Two repository secrets are needed: `ANDROID_KEYSTORE_BASE64` and
`ANDROID_KEYSTORE_PASSWORD`. Every release must be signed with the same keystore, or
phones refuse the update.

</details>

## Good to know

- This is a hobby project without regular maintenance. Found a problem?
  [Open an issue](https://github.com/Jotirmoy69/Witkin/issues/new/choose).
- Music is found and streamed from YouTube Music and JioSaavn without an API key.
  These sources are unofficial: they can change without notice, and some songs may not
  play or download.
- The iPhone build is only checked in a simulator, not on a real iPhone.
- Witkins is not affiliated with YouTube, JioSaavn, Spotify, Apple or Google.

## Credits

The dancing play button, rolling numbers and scroll fade follow components from
[Skiper UI](https://skiper-ui.com) by [Gxuri](https://x.com/gxuri__).

## License

[MIT](LICENSE) · Made by [@wizard.sense](https://www.instagram.com/wizard.sense/) AKA Jotirmoy
