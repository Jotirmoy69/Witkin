<p align="center">
  <img src="docs/screenshots/hero.png" alt="Witkins: library, now playing and a playlist" width="100%">
</p>

<p align="center">
  A personal music player for Android, in off-white and ink, with a vinyl record at its heart.<br>
  Motion and type follow Apple's guidelines.
</p>

<p align="center">
  <a href="../../releases/latest"><b>Download the latest APK</b></a>
</p>

<p align="center">
  <img src="docs/screenshots/more.png" alt="Sign in, listening stats and settings" width="100%">
</p>

It is a hobby project. Music is found and streamed from YouTube Music and
JioSaavn without any API key or account.

## Features

**Listening**
- Background playback with notification controls
- Queue with *Play Next*, *Add to Queue* and autoplay
- Time-synced or plain lyrics
- Sleep timer by minutes or by songs
- Playback speed, streaming quality and an equalizer with presets
- Shows the name of the connected Bluetooth device

**Discovery**
- Search for songs, artists and albums
- Trending songs, charts, top artists, moods and genres
- Artist and album pages
- Play any YouTube link as audio

**Library**
- Playlists with their own pictures, pinning and share links
- Liked songs and followed artists
- Smart Shuffle
- Downloads that other music apps on the phone can also play
- Play the audio files already on the phone
- Import a public Spotify or YouTube playlist
- Listening history and stats

**Together**
- Jam: listen to the same queue with friends

**Your account**
- Sign in with Google
- Playlists, likes, queue, history, stats and settings come back after a reinstall

**Updates**
- The app checks GitHub for a newer release and installs it (on iPhone, it opens the download page)

## Install

Download the latest APK from [Releases](../../releases) and open it on an
Android phone. You may need to allow installs from your browser or file manager.

### iPhone

Releases also carry an unsigned `.ipa`. Install it with
[SideStore](https://sidestore.io), [AltStore](https://altstore.io) or
[Sideloadly](https://sideloadly.io), which sign it with your own Apple ID. With a
free Apple ID the app must be refreshed every 7 days; don't delete it first, or
its downloads and playlists go with it.

To get updates inside SideStore or AltStore, add this source there once:

```
https://raw.githubusercontent.com/Jotirmoy69/Witkin/altstore/apps.json
```

The app also tells you when there is a new version and opens its download page.
With Sideloadly, install the new `.ipa` over the old app.

Sign-in, sync, Jam, the equalizer and songs already on the phone are Android only.

## Development

Built with Expo SDK 56, React Native 0.85, expo-router, Zustand, Reanimated 4
and `@rntp/player`. It uses native modules, so it needs a development build
rather than Expo Go.

```bash
npm install            # also applies the patches in patches/
npm run android        # build and run on a device or emulator
npm start              # start the dev server for an installed build
```

Checks:

```bash
npx tsc --noEmit       # typecheck
npm run lint
npm run test:sources   # tries real searches and downloads; needs a network
```

### Project layout

```
src/
  app/          routes (expo-router)
  screens/      one file per screen
  components/   player, layout and shared UI
  sources/      YouTube Music, JioSaavn and playlist import
  player/       playback engine and listening tracker
  store/        Zustand stores, saved on the phone
  design/       colours, type, spacing and motion
modules/        native Android modules: audio output name, equalizer
patches/        fixes applied to @rntp/player
```

## Releases

Every push to `main` that changes more than Markdown builds a signed APK and
publishes it as a release (`.github/workflows/release.yml`), then adds an
unsigned IPA (`.github/workflows/ios.yml`) and updates the SideStore and AltStore
source on the `altstore` branch. Push to a branch named `ios/...` to
try an iPhone build without releasing. The release workflow needs
two repository secrets, `ANDROID_KEYSTORE_BASE64` and
`ANDROID_KEYSTORE_PASSWORD`. Every release must be signed with the same
keystore, or phones will refuse the update.

Accounts, sync and Jam use Supabase (`supabase/migrations`). A daily workflow
keeps the free project from pausing.

## Known limits

- This is a hobby project without regular maintenance. It may stop working at any time.
- Android is the tested platform. The iPhone build is only checked to open in a
  simulator, not tried on a real iPhone.
- The sources are unofficial, so they can change or refuse a request without
  notice, and some songs may not play or download.
