# Word Garden for Android

The APK packages the Vite production build and the bundled Google ML Kit Latin text recognition model. It does
not need a local server. Use an up-to-date Android System WebView. The minimum
OS version is Android 9 (API 28), target Android 15 (API 35).

## Install and transfer progress

Open `out/WordGarden.apk` on your Android device. Installing a newer build
signed with the same key updates the app without clearing its data. Do not
uninstall first. Signed-out browser and Android saves are independent.
When built with the [Firebase settings](../README.md#optional-family-accounts-firebase-spark-only), use **Family sign-in** to load the same account on both devices.
Sign in first on the device with your existing gardens and accept the copy prompt.
Wait for **Saved to family account** before switching devices. To move gardens manually,
choose **Grown-up tools → Export family backup** on the gardener picker,
then restore that JSON in the app. A family restore replaces the current
family, so back up any existing app gardens first.

Offline: spelling practice, gardens, photos, backups, built-in word clues,
and installed local English voices. Kokoro requires a first download;
remote voices and dictionary lookups use the network when enabled.
If the phone has no local speech engine, use **Look & remember** or install
an English voice in Android's text-to-speech settings.

For printed lists, select several photos at once (long-press the first in Android Files) or choose **Add more**. Crop and rotate each separately. Scans run locally and work offline. [ML Kit](https://developers.google.com/ml-kit/terms) sends usage and performance metrics to Google, not your photos or recognized text.

## Rebuild

Install the project dependencies with npm. Use Node 24, a JDK 17, Android SDK
Platform 35, Build Tools 35.0.0, Gradle 8.10.2 and unzip. Set `JAVA_HOME` and
`ANDROID_HOME` to those installations. Set GRADLE_BIN if Gradle is not on your PATH. The first build fetches Gradle dependencies. From the repository root:

```sh
npm test
bash android/build.sh
```

The script verifies alignment, signature and the presence of each staged web asset (the browser-only Tesseract model and engine are excluded).
It creates a **local signing identity** on the first build. Keep the ignored
`android/local/` directory private and back it up securely to sign future
updates. Only distribute the APK, not the signing files. Increment
`versionCode` in build.gradle for future releases.

## Smoke checks

- Create profiles and lists, play both modes, check a typo, guided retry,
  independent success, completed harvest and restart.
- Relaunch or update without uninstalling; verify saved progress.
- On an offline emulator, import two printed PNGs with overlapping words and check for duplicates.
- Export a garden, restore it, and verify a second copy with the same progress.
- Check a device without TTS and one with a local English voice. Load and
  play the optional natural voice on a network-enabled device.
