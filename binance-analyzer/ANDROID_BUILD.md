Android APK build (command-line) for the Capacitor app
=====================================================

This document explains how to build a signed Android APK (or AAB) from the web app in `public/` using Capacitor and the Android Gradle toolchain. Building requires Android Studio / Android SDK / command-line tools available on your machine.

Prerequisites
- Java JDK (11+), Android SDK (platforms & build-tools), and Android Studio (recommended) installed and configured.
- `ANDROID_HOME` / `ANDROID_SDK_ROOT` env var pointing to your Android SDK installation.
- `npx cap add android` has been run (creates `android/` folder). If not, run `npx cap add android`.

High-level steps
1. Ensure web assets are ready (the `public/` folder contains the built web app).
2. Copy `public/` into the native project: `npx cap copy`.
3. Build the Android project using Gradle: `./gradlew assembleRelease` (or `bundleRelease` for AAB).
4. Sign the APK (if not signed automatically by a signingConfig), verify, and align.

Quick commands
```bash
cd binance-analyzer
# copy web assets into the native android project
npx cap copy

# open Android Studio if you prefer GUI
npx cap open android

# or build from the command line (from the generated android/ folder)
cd android
./gradlew assembleRelease

# the unsigned release APK will typically be at:
# app/build/outputs/apk/release/app-release-unsigned.apk

# if you configured signing in Gradle, the signed apk will be at:
# app/build/outputs/apk/release/app-release.apk
```

Creating a keystore (one-time)
```bash
keytool -genkey -v -keystore my-release-key.jks \
  -alias my-key-alias -keyalg RSA -keysize 2048 -validity 10000
```

Use a secure password and store `my-release-key.jks` somewhere safe (do NOT commit it to git).

Signing options
1) Add signing config to `android/app/build.gradle` (recommended)

Edit `android/app/build.gradle` (in the Android project created by Capacitor) and add a `signingConfigs` block under `android` and reference it from `buildTypes.release`.

Example snippet to add (replace password/alias/keystore values):

```groovy
android {
  signingConfigs {
    release {
      storeFile file('my-release-key.jks')
      storePassword System.getenv('KEYSTORE_PASSWORD') ?: 'your_store_password'
      keyAlias System.getenv('KEY_ALIAS') ?: 'my-key-alias'
      keyPassword System.getenv('KEY_PASSWORD') ?: 'your_key_password'
    }
  }

  buildTypes {
    release {
      signingConfig signingConfigs.release
      minifyEnabled false
      // proguard settings if needed
    }
  }
}
```

Recommended: do NOT hard-code passwords in the file. Instead add them to `~/.gradle/gradle.properties` or pass via environment vars. Example `~/.gradle/gradle.properties`:

```
KEYSTORE_PASSWORD=your_store_password
KEY_ALIAS=my-key-alias
KEY_PASSWORD=your_key_password
```

2) Sign the APK manually (if you built an unsigned APK)

```bash
# align (optional; modern gradle tasks may already align)
${ANDROID_SDK_ROOT}/build-tools/<version>/zipalign -v -p 4 \
  app-release-unsigned.apk app-release-unsigned-aligned.apk

# sign
${ANDROID_SDK_ROOT}/build-tools/<version>/apksigner sign --ks /path/to/my-release-key.jks \
  --out app-release-signed.apk app-release-unsigned-aligned.apk

# verify
${ANDROID_SDK_ROOT}/build-tools/<version>/apksigner verify app-release-signed.apk
```

Notes about backend endpoints and networking
- If the mobile app (APK) calls relative paths like `/api/analyze`, the app will try to contact the origin where the web app is hosted (when loaded from assets that are local, that origin is `file://` and relative requests won't work). You need to change the frontend to use an absolute URL for the backend (for example, `https://api.example.com/api/analyze`).
- A common pattern: add a configuration placeholder in `public/app.js` that reads `window.__API_BASE__` (set during build or injected in the native container) and falls back to a default. Or set the base URL via Capacitor's runtime config.

CI / headless build tips
- On a CI server you can run `./gradlew bundleRelease` to produce an AAB and sign via `apksigner` using the keystore available in CI secrets.

Troubleshooting
- If Gradle fails due to SDK not found, ensure `ANDROID_SDK_ROOT` is correct and `sdkmanager` has required platforms and build-tools installed.
- Use Android Studio -> Sync Project with Gradle Files to get helpful diagnostics.

Security & signing best practices
- Keep keystore and passwords out of source control. Use CI secrets or `~/.gradle/gradle.properties` on build machines.
- Rotate keys if they are compromised. For Play Store, keep the same key for updates (or use Play App Signing service).

If you want, I can also:
- Add a small script template `scripts/build-android.sh` that runs the copy + gradle build and checks outputs.
- Add a Gradle `release-signing.properties` template that reads from environment variables.
