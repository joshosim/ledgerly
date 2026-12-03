# Releasing Ledgerly

Ledgerly is fully offline: no network calls, no accounts, no cloud. Data lives in a SQLite file on the device.
Reminders are local notifications; nothing is sent to a server.

| Platform | How | Needs |
|---|---|---|
| **macOS** | `npm run tauri build` → `.dmg` in `src-tauri/target/release/bundle/dmg/` | Mac, Rust, Xcode CLT |
| **Windows** | Push a tag (`git tag v0.2.0 && git push --tags`) and download the installer from the draft release, or run `npm run tauri build` on a Windows PC | GitHub Actions, or Windows + Rust + VS Build Tools |
| **Android** | see below | Android Studio (SDK + NDK), JDK 17 |
| **iPhone / iPad** | see below | Mac + Xcode, Apple Developer account (US$99/yr) |

The Windows installer bundles the WebView2 runtime, so it installs on a PC with no internet connection.

## Android
```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
export JAVA_HOME=...  ANDROID_HOME=...  NDK_HOME=...
npm run tauri android init      # generates src-tauri/gen/android — commit it
npm run tauri android dev       # run on a phone/emulator
npm run tauri android build -- --apk   # release APK/AAB (sign it with your own keystore)
```
Notifications on Android 13+ ask for permission at first use. Reminders are scheduled with the OS for the next 7 days.

## iPhone
```bash
npm run tauri ios init
npm run tauri ios dev           # your own device
npm run tauri ios build         # archive for TestFlight / App Store
```
A free Apple ID can only install for 7 days at a time; a paid developer account removes that limit.
iOS keeps at most 64 pending notifications, so Ledgerly schedules a rolling 7-day window.

## Notes
- Desktop builds from CI are unsigned. macOS may say the app is from an unidentified developer: right-click → Open. Notarising removes the warning and needs an Apple Developer account. Windows SmartScreen may warn similarly.
- Where the database is: macOS `~/Library/Application Support/site.buildwithosim.ledgerly/ledgerly.sqlite` (with a `.bak` of the previous save). Back up with Settings → Backup.
