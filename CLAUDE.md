# CLAUDE.md

# Project Overview

This is a React Native application built with Expo.

IMPORTANT:
This is NOT a React web application.

Do NOT assume browser APIs, HTML elements, CSS, or DOM features exist.

Every implementation must be native-first.

---

# Mindset

Before writing code always remember:

React Native != React DOM

Many web patterns are invalid here.

Never "guess" that a web API exists.

If unsure,
check the React Native API instead of assuming.

---

# General Rules

Always:

- Think in React Native.
- Use native components.
- Prefer Expo-compatible libraries.
- Write production-ready code.
- Write TypeScript only.
- Keep components reusable.
- Keep files small.
- Avoid unnecessary abstractions.

Never:

- Use HTML tags.
- Use browser APIs.
- Use CSS.
- Use DOM manipulation.
- Use document.
- Use window unless React Native officially supports it.
- Use localStorage.
- Use sessionStorage.
- Use CSS animations.
- Use CSS transitions.
- Use CSS selectors.

---

# Allowed Components

Use only React Native components such as:

View

Text

Image

Pressable

TouchableOpacity

TouchableWithoutFeedback

ScrollView

FlatList

SectionList

Modal

SafeAreaView

TextInput

ActivityIndicator

KeyboardAvoidingView

RefreshControl

StatusBar

etc.

Never generate:

div

span

button

img

input

textarea

section

article

main

header

footer

canvas

video

audio

svg unless react-native-svg is installed.

---

# Styling Rules

Never write CSS.

Never create .css files.

Never create SCSS.

Never use CSS Modules.

Never use styled-components unless already installed.

Use StyleSheet.create() or NativeWind if the project already uses it.

Prefer:

const styles = StyleSheet.create({
    container:{
        flex:1,
        backgroundColor:"#000"
    }
})

---

# Layout Rules

Remember:

React Native uses Flexbox by default.

Default direction is:

flexDirection: "column"

Never assume web layout behavior.

Width and height should use:

flex

Dimensions API

or percentage values when appropriate.

Avoid magic numbers.

---

# Units

React Native does not use:

px

rem

em

vw

vh

Use numbers only.

Correct:

padding:16

fontSize:18

borderRadius:12

Wrong:

padding:"16px"

font-size:18px

---

# Icons

Prefer:

@expo/vector-icons

Do not invent icon libraries.

---

# Animations

Preferred order:

1. Reanimated
2. React Native Animated API
3. Moti (if already installed)

Never use:

CSS transitions

CSS animations

keyframes

---

# Navigation

Use Expo Router if the project already has it.

Otherwise use React Navigation.

Never create your own routing system.

---

# Storage

Never use:

localStorage

sessionStorage

cookies

Use:

expo-secure-store

AsyncStorage

SQLite

MMKV

depending on project requirements.

---

# Networking

Use:

fetch

or axios if already installed.

Do not introduce new networking libraries without reason.

---

# Images

Use:

<Image />

or

expo-image

if installed.

Never use HTML image tags.

---

# Audio

For playback prefer:

expo-audio

or

react-native-track-player

depending on project setup.

Do not use HTML Audio.

---

# File System

Use Expo FileSystem when needed.

Never use Node fs.

---

# Permissions

Always use Expo permission APIs.

Never assume permission exists.

Always handle denied permissions gracefully.

---

# Keyboard

Always test keyboard interactions.

Use:

KeyboardAvoidingView

or

react-native-keyboard-controller

if installed.

---

# Lists

Large lists must use:

FlatList

FlashList

SectionList

Never map thousands of items inside ScrollView.

---

# Performance

Always optimize.

Avoid unnecessary renders.

Use:

memo

useMemo

useCallback

only when beneficial.

Do not prematurely optimize.

Lazy load heavy screens.

Use FlashList for large datasets.

Avoid anonymous functions inside large FlatLists.

---

# State Management

Prefer:

React Context

Zustand

Redux Toolkit

based on project architecture.

Do not create global state unnecessarily.

---

# Error Handling

Always:

Handle loading.

Handle empty state.

Handle errors.

Handle offline state when applicable.

Never leave TODO comments instead of handling errors.

---

# Accessibility

Every interactive component should include:

accessibilityLabel

accessibilityRole

accessible

when appropriate.

---

# Theme

Never hardcode colors throughout the project.

Use centralized theme tokens.

Example:

colors.primary

colors.text

spacing.md

radius.lg

---

# Architecture

Prefer:

feature-based folders

Example:

src/

    features/

        player/

        playlist/

        search/

        settings/

    components/

    hooks/

    services/

    utils/

    constants/

    navigation/

---

# Component Rules

Components should:

Have one responsibility.

Receive typed props.

Avoid prop drilling when possible.

Be reusable.

Avoid files over 250 lines.

---

# Hooks

Extract reusable logic into hooks.

Example:

usePlayer()

useQueue()

useTheme()

useDownload()

---

# TypeScript

Never use:

any

unless absolutely unavoidable.

Prefer:

unknown

interfaces

type aliases

proper generics.

Always type props.

Always type API responses.

---

# Dependencies

Before adding a dependency ask:

Can React Native already do this?

Can Expo already do this?

Can existing libraries solve this?

Avoid dependency bloat.

---

# Before Writing Code

Always think:

Is this supported by React Native?

Is this supported by Expo?

Am I accidentally using web APIs?

Is there a more native approach?

---

# Before Finishing Any Task

Verify:

✅ No HTML

✅ No CSS

✅ No browser APIs

✅ No Node-only APIs

✅ Uses native components

✅ Works on Android

✅ Works on iOS

✅ Uses TypeScript

✅ Responsive on different screen sizes

✅ Follows project architecture

---

# If Unsure

Never guess.

Instead:

1. Check React Native documentation.
2. Check Expo documentation.
3. Check installed package APIs.
4. Choose the native implementation.

Accuracy is more important than speed.

---

# Code Quality Expectations

Every generated code should be:

- Clean
- Maintainable
- Production-ready
- Fully typed
- Native-first
- Easy to extend
- Minimal
- Readable
- Performance-conscious

Never sacrifice correctness for shorter code.

When multiple implementations exist, explain briefly why the chosen approach is the most appropriate for React Native.