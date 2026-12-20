# Telugu Podcast app

Android app built with React Native and Expo (SDK 58). iOS is not supported.
The web version is only for checking screens on a computer.

## Open it on your Android phone

1. Install **Expo Go** from the Play Store.
2. In this folder run `npm start`.
3. Scan the QR code. Phone and computer must be on the same Wi-Fi.

## What to change, and where

| What | File |
| --- | --- |
| UPI ID, referral link, coin packs, free episodes, episode price | `src/config.ts` |
| Series names, prices, colours, audio links | `src/data/series.ts` |
| Cover pictures | `assets/covers`, `assets/art`, `assets/titles`, then list them in `src/data/images.ts` |
| Colours of the whole app | `src/theme.ts` |
| Player speeds, advance episodes and their price | `src/config.ts` |
| Starting coins (`START_COINS`) and sample history | `src/lib/store.ts` |

Audio: add an `audio` function to a series, for example
`audio: (n) => \`https://your-server.com/agni/${n}.mp3\``.
Without it, every episode plays `assets/audio/sample.mp3`.

## Folders

- `src/app`: one file per screen
- `src/components`: shared parts, the player, the splash and the popups (`sheets`)
- `src/lib`: coins and saved data, audio player, navigation

Sound on Android plays through expo-video (`src/lib/engine.android.ts`), because expo-audio stops at 2x speed.

## Before you publish

- Coins, purchases and payment requests are only saved on the phone. They must move to a server, or users can change them.
- "Test only: approve as admin" shows only while developing. In a published app, payment requests stay waiting until a server approves them.
- Login is not connected. Add your server calls in `src/lib/auth.ts`. "Skip sign in" shows only while developing.
- Linked accounts and downloads only change on screen. They are not connected yet.
