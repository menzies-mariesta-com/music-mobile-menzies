# Store packaging notes

## Android (Play Store)

- `appId`: `com.mariesta.menzies.mobile.music`
- Permissions: `INTERNET`, `WAKE_LOCK`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`
- Library access: Storage Access Framework via file picker (no `MANAGE_EXTERNAL_STORAGE`)
- Background: Capgo NativeAudio notification + media playback FGS type
- Build: `npm run cap:sync` then open Android Studio (`npm run cap:android`)

## iOS (App Store)

- Display name: Menzies Music
- `UIBackgroundModes`: `audio`
- Library access: Files / document picker + security-scoped bookmarks
- Format matrix: mp3/aac/m4a/wav solid; flac OK on recent iOS; ogg may need decode fallback
- Build on macOS: `npm run cap:sync` then `npm run cap:ios`

## Privacy nutrition labels (suggested)

- Music / Audio files: user-selected local only
- Optional network: lyrics (LRCLIB), MusicBrainz, ListenBrainz/Last.fm, artwork (iTunes search)
- No account, no tracking SDK in this codebase

## Icons / splash

Replace default Capacitor mipmaps and LaunchScreen with brand art before store submit.
