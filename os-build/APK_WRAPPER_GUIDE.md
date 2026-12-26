# Standalone Web-to-APK Wrapper Guide (TWA & Capacitor)

Callidus OS's web interface (`ui/`) already works as an **installable Progressive Web App (PWA)** on Android Chrome and iOS Safari with zero compilation. If you also want a standalone signed **`.apk`** to sideload or distribute, wrap the web shell using **Option A (Bubblewrap / Trusted Web Activity)** or **Option B (Capacitor)**.

> **Important limitation:** Wrapping the web shell into an APK gives you a convenient launcher icon and full-screen Android container, **not** privileged OS control. Kernel tuning, `fastboot`, hardware sensor kill-switches, and SELinux isolation require flashing the real AOSP 15 ROM from `os-build/`.

---

## Prerequisites (Any Linux, macOS, or Windows Machine)
- **Node.js 20+** and `npm`
- **JDK 17+** (OpenJDK 17 or Android Studio embedded JDK)
- **Android SDK** (`ANDROID_HOME` pointing to SDK with Build-Tools 34+ & Platform 35)

---

## Option A — Trusted Web Activity (Bubblewrap) *(Recommended)*

Best when wrapping your live hosted HTTPS Callidus OS URL. Smallest APK (~2 MB), uses the phone's updated Chrome engine, and automatically inherits updates from your server.

### 1. Install Bubblewrap CLI
```bash
npm install -g @bubblewrap/cli
```

### 2. Initialize from the Callidus Web App Manifest
```bash
mkdir callidus-twa && cd callidus-twa
bubblewrap init --manifest=https://<your-hosted-domain>/manifest.webmanifest
```
Answer the prompts:
- Package ID: `org.callidusos.shell`
- Signing key: create a new release keystore (back it up offline!)
- Display mode: `standalone`

### 3. Build the Signed APK / AAB
```bash
bubblewrap build
```
Output files:
- `app-release-signed.apk` — ready to sideload with `adb install app-release-signed.apk`
- `app-release-bundle.aab` — ready for Play Console if publishing

### 4. Remove the Browser Address Bar (Digital Asset Links)
Host `/.well-known/assetlinks.json` at `https://<your-hosted-domain>/.well-known/assetlinks.json` using the SHA-256 fingerprint printed by `bubblewrap fingerprint` so Chrome verifies domain ownership and runs strictly full-screen:
```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "org.callidusos.shell",
      "sha256_cert_fingerprints": ["<YOUR_RELEASE_CERT_SHA256>"]
    }
  }
]
```

---

## Option B — Capacitor Android Project

Best when you want a self-contained Android Studio project bundling the static `ui/` assets inside the APK itself (connecting to your backend API URL via HTTPS).

### 1. Create a Capacitor Wrapper Directory (outside `os-build/`)
```bash
mkdir callidus-capacitor && cd callidus-capacitor
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Callidus OS" "org.callidusos.shell" --web-dir ../ui
npx cap add android
```

### 2. Point API Requests to Your Hosted Server
Inside `capacitor.config.json`, configure `server.url` to your live HTTPS server (or patch your API base URL inside the copy of `ui/app.js` if bundling offline UI assets with a remote backend):
```json
{
  "appId": "org.callidusos.shell",
  "appName": "Callidus OS",
  "webDir": "../ui",
  "server": {
    "url": "https://<your-hosted-domain>",
    "cleartext": false
  }
}
```
Sync web assets and config:
```bash
npx cap sync android
```

### 3. Build a Signed Debug or Release APK
```bash
cd android
# Quick debug APK for local testing:
./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```
For a release APK:
```bash
keytool -genkey -v -keystore callidus-release.jks -keyalg RSA -keysize 4096 -validity 10000 -alias callidus
# Open in Android Studio -> Build -> Generate Signed Bundle / APK...
# Or configure signingConfigs in android/app/build.gradle and run:
./gradlew assembleRelease
```

### 4. Install onto Your Android Phone
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Which Option Should I Pick?
| Goal | Recommended Path |
| --- | --- |
| Try Callidus OS on your phone in 2 minutes | **Install PWA** from Chrome / Safari |
| Share a small sideloadable APK pointing at your hosted server | **Option A: Bubblewrap TWA** |
| Customize native Android plugins or open in Android Studio | **Option B: Capacitor** |
| Real password vault APK on Android | Compile `KeePassDX-4.6.3.zip` via `os-build/scripts/02b_build_keepassdx.sh` |
| Replace Android OS itself on unlocked hardware | Build the **AOSP 15 ROM** in `os-build/` (see `INSTALL.md`) |
