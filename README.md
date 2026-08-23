# Menzies Music

Personal local music player for Android and iOS. SvelteKit SPA + Capacitor + menzies-design-wash-ui.

## Stack

- SvelteKit (`adapter-static`, SPA)
- Capacitor 8
- `@menzies-mariesta-com/menzies-design-wash-ui`
- `@capgo/capacitor-native-audio` (native playback)
- Local library store (Preferences / localStorage; SQL schema ready for SQLite)

## App identity

- Capacitor `appId`: `com.mariesta.menzies.mobile.music`
- Data folder: `menzies/com.mariesta.menzies.mobile-music`
- Icon: Lucide Disc3 + mineral wash (blue, ochre, rose); master `static/app-icon.svg`

## Develop

```bash
npm install
npm run dev
```

## Native

```bash
npm run build
npx cap add android   # once
npx cap add ios       # once (macOS)
npm run cap:sync
npx cap open android
```

Pick a music folder in Settings. On web, directory file picker indexes tags via `music-metadata`.

## Store notes

- Android: `foregroundServiceType=mediaPlayback`
- iOS: `UIBackgroundModes` audio
- Prefer SAF / security-scoped bookmarks (no broad all-files access)

## License

Copyright (C) 2026 Mariesta. Licensed under the GNU General Public License v3.0 or later. See [LICENSE](LICENSE).
