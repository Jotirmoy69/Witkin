# Witkin

A quietly editorial music streaming app for iOS & Android. Off-white canvas,
warm near-black ink, and soft pastel gradient orbs as the only colour moments —
print-magazine restraint over developer-tool neon. Search and playback are
powered by the YouTube Data API + a hidden YouTube iframe player.

Built with **Expo SDK 56**, **expo-router**, **React Native 0.85**, **React 19**,
**Zustand**, and **Reanimated 4**.

---

## Screens

| Screen | What it does |
| --- | --- |
| **Home** | Time-aware greeting under a peach orb bloom, a horizontal "Recently played" rail, a lavender-orb "Featured" card, and a "Recommended" list. Everything is tappable and plays real audio. |
| **Search** | White rounded search field → 300 ms-debounced YouTube music search. Three pulsing skeleton rows while loading; graceful empty / offline / quota states. |
| **Library** | Pill toggle between **Liked Songs** (list) and **Playlists** (2-up grid). FAB opens a create-playlist sheet. |
| **Now Playing** | Full-screen dark modal — the one dark surface in the app. Rose orb behind 72 %-width album art, springy heart like-toggle, seekable progress, full transport row, and a volume slider. **Swipe down to dismiss.** |
| **Mini Player** | Persistent bar above the tab bar with artwork, title/artist, play-pause + next, and a hairline progress sliver. Tap to open Now Playing. |

---

## Tech stack

- **Runtime:** Expo SDK 56, React Native 0.85, React 19.2 (Hermes)
- **Navigation:** expo-router (file-based) — tabs group + modal route
- **State:** Zustand (`playerStore`, `libraryStore`)
- **Player:** `react-native-youtube-iframe` (over `react-native-webview`)
- **Fonts:** `@expo-google-fonts` — Inter 400/500/600 + EB Garamond (display)
- **Gradients:** `react-native-svg` radial orbs
- **Icons:** `@expo/vector-icons` (Feather)
- **Gestures / animation:** `react-native-gesture-handler` + `react-native-reanimated`

---

## Getting started

### 1. Install dependencies

```bash
npm install
```

> The project is already wired for SDK 56. If you reinstall from scratch and hit
> a peer-dependency resolver error from `react-native-youtube-iframe` on React 19,
> install with `npm install --legacy-peer-deps`.

### 2. Configure your API key

Create / edit `.env` in the project root:

```bash
EXPO_PUBLIC_YOUTUBE_DATA_API_KEY=your_key_here
```

- The **`EXPO_PUBLIC_`** prefix is required — Expo only inlines prefixed env vars
  into the client bundle.
- Get a key from the [Google Cloud Console](https://console.cloud.google.com):
  create a project → enable **YouTube Data API v3** → create an API key.
- Restart the dev server after editing `.env` (env vars are inlined at build time).

### 3. Run

```bash
npx expo start
```

Then:

- **iOS:** press `i` (simulator) or scan the QR in Expo Go on a device.
- **Android:** press `a` (emulator) or scan the QR in Expo Go.

`react-native-webview` (which backs the player) ships inside Expo Go on SDK 56,
so **playback works in Expo Go** — no custom development build required.

---

## API usage

### Search — `search.list`

```
GET https://www.googleapis.com/youtube/v3/search
    ?part=snippet&type=video&videoCategoryId=10
    &maxResults=20&q={query}&key={KEY}
```

`videoCategoryId=10` scopes results to **Music**.

### Durations — `videos.list` (one batched call)

```
GET https://www.googleapis.com/youtube/v3/videos
    ?part=contentDetails&id={id1,id2,…}&key={KEY}
```

All result IDs are resolved in a **single** request, then ISO-8601 durations
(`PT3M45S`) are parsed to `3:45` and merged into each result. A duration failure
never sinks the search — results still render.

### Error handling

Errors are modelled (`YouTubeApiError` with a `kind`) and surfaced as graceful
empty states:

| Kind | UI |
| --- | --- |
| `network` | "You're offline." |
| `missingKey` | "No API key." (with the fix) |
| `quota` | "Search is resting." (invalid key / quota exceeded) |
| `unknown` | "Something broke." |

---

## Project structure

```
src/
  design/tokens.ts        ← single source of truth for the design system
  types/index.ts          ← domain + YouTube API types (no `any`)
  api/youtube.ts          ← search, batched durations, ISO-8601 parsing
  data/catalog.ts         ← curated seed songs (real YouTube IDs) for Home
  store/
    playerStore.ts        ← queue, transport, shuffle/repeat, recents, seek
    libraryStore.ts       ← liked songs + playlists (CRUD)
  hooks/
    useDebounce.ts
    useYouTubeSearch.ts    ← debounced, abortable search w/ status machine
    useYouTubePlayer.ts    ← glue between the store and the hidden player
  components/
    ui/                    ← Text, Button, BadgePill, GradientOrb, SongRow,
                             SongCard, PlaylistCard, SkeletonRow, ProgressBar,
                             VolumeSlider, EmptyState, SectionHeader
    player/                ← PlayerHost, MiniPlayer, PlayerControls,
                             NowPlayingScreen
  screens/                 ← HomeScreen, SearchScreen, LibraryScreen
  app/                     ← expo-router routes
    _layout.tsx            ← fonts + splash + providers + modal stack
    (tabs)/_layout.tsx     ← custom tab bar + mounts the persistent player
    (tabs)/{index,search,library}.tsx
    now-playing.tsx        ← modal route
```

### How playback persists across screens

A **single** hidden `<YoutubePlayer>` lives in `PlayerHost`, mounted once in the
tabs layout — so audio keeps playing as you move between Home, Search, Library,
and the Now Playing modal. All UI reads from `playerStore`; the host reflects the
store's commands (play/pause, track changes, seeks via a `seekToken` nonce) and
reports state back (buffering, ended → auto-advance, authoritative duration).

---

## Design system

`src/design/tokens.ts` is the **single source of truth**. Every `StyleSheet`
references it — there are **no hardcoded hex values** anywhere else in the app
(enforceable: `grep -rE '#[0-9a-fA-F]{3,8}' src --include=*.tsx | grep -v tokens.ts`
returns nothing).

- **Colours** — warm-neutral ink/canvas ramp + 5 pastel gradient stops.
- **Typography** — EB Garamond display (weight kept light — never bold), Inter for
  body / nav / captions.
- **Spacing** — 4 px base scale. **Radius** — `xs`…`pill`. **Shadow** — one soft
  card tier.

### Two intentional deviations from the original spec

1. **Navigation → expo-router, not `@react-navigation`.** This project is on
   **Expo SDK 56**, which ships file-based routing as the default. The spec's
   `RootNavigator` / `TabNavigator` map onto `app/_layout.tsx` and
   `app/(tabs)/_layout.tsx`; the modal is the `now-playing` route.

2. **Display font: EB Garamond `400Regular`, not `300Light`.** Google Fonts does
   not publish a 300 weight for EB Garamond — its lightest cut is 400. Garamond
   Regular is itself a delicate, light-feeling serif, which preserves the
   "editorial, never bold" intent. (Drop a Waldenburg Light `.ttf` into the font
   map in `app/_layout.tsx` to use the licensed face.)

---

## Quality notes

- **TypeScript throughout, zero `any`.** `npx tsc --noEmit` is clean.
- **Lint clean.** `npx expo lint` passes with no warnings.
- **Token-only styling.** No colour, font, spacing, or radius literal lives
  outside `tokens.ts`.
- **Accessible.** Every icon-only button has an `accessibilityLabel`; tap targets
  meet the 44 px minimum.
- **Performant lists.** `FlatList` with `keyExtractor` + `getItemLayout` (fixed
  row height) and `React.memo`'d `SongRow` / `SongCard`.
- **No FOUT.** Fonts load behind the native splash screen via `useFonts` +
  `expo-splash-screen`.

## Scripts

```bash
npm start          # expo start
npm run android    # expo start --android
npm run ios        # expo start --ios
npm run lint       # expo lint
npx tsc --noEmit   # typecheck
```
