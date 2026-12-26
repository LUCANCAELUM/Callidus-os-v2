# Callidus OS `v0.3.0`

> **C**ryptographic **A**nonymity, **L**east-Privilege, **L**ayer-Isolated, **I**mmutable, **D**eterministic, **U**nlinkable **S**andbox

Callidus OS combines an **installable privacy-first mobile OS web shell (PWA)** (`ui/`, `server.js`, `phone-store.js`) with a **Linux AOSP 15 build blueprint & starter system app suite** (`os-build/`) for compiling, signing with your own offline RSA-4096 AVB key, and flashing onto supported unlocked-bootloader ARM64 phones.

---

## Screenshots

### 1. Lock Screen & Mobile Shell
> *Glassmorphic lock widgets, privacy status pill, notification threads, now playing bar, and silk-glass typography.*

![Callidus OS Lock Screen & Shell](src/assets/images/callidus_os_ui_showcase_1797856310232.jpg)

### 2. Linux Kernel Configuration & CPU Frequency Scaling
> *Interactive prime/efficiency clock curves, live thermal throttle visualizer, governor profile selector, LSM security hooks, and hardening sysctl flags.*

![Callidus OS Kernel Config](src/assets/images/callidus_os_settings_kernel_1797856323910.jpg)

---

## What's Inside

### Interactive Mobile Shell & PWA (`ui/`, `server.js`, `phone-store.js`)
- **Gesture-Driven Mobile Shell:** Pointer-driven edge-back swipes, shared-element icon-to-window morphing, Gesture Pill navigation (plus 3-button parity), spring-physics Edge Panel, split Notifications & Quick Panel shade, and a **fluid glassmorphic home screen widget stack**.
- **Installable Progressive Web App (PWA):** Web App Manifest, service worker (`ui/sw.js`), offline shell caching, offline banner, adaptive/maskable icons, and an in-app install flow (Android Chrome prompt + iOS Safari instructions).
- **Hardware Sensors Telemetry:** Dedicated **Hardware Sensors** app featuring real-time magnetometer compass, gyroscope horizon & waveform visualizer, ambient light lux arc dial & history, calibration, and sensor-noise toggles.
- **Post-Quantum Lattice Vault:** Interactive ML-KEM / ML-DSA simulation supporting key encapsulation, decapsulation, and ciphertext tamper rejection.
- **Mixnet Circuit Graph & Packet Inspection:** Interactive Tor/I2P SVG hop visualization paired with telemetry for Curve25519 sealed payloads, OHTTP-HPKE frames, Poisson cover chaff, and netfilter egress rules.
- **Kernel Config, Thermal Policy & CPU Quotas:** Governor selector, interactive thermal throttling curves (`dynamic`, `aggressive`, `disabled`), per-app CPU resource quotas, LSM security hooks (**SELinux**, **AppArmor**, **Lockdown**, **Yama**, **Landlock**), 10 hardening `sysctl` flags, and live `dmesg` decoder.
- **Permissions Manager & 24-Hour Audit Timeline:** Review Camera, Microphone, and Location requests (`Deny / Once / Allow`), global hardware kill-switches, one-tap **Revoke all**, and a filterable **24-hour permission & sensor access audit timeline**.
- **Settings, Encrypted Backup & Fastboot Controls:** Full Settings suite including **System, Backup & Install** (Light/Dark theme toggle, client-side WebCrypto PBKDF2 + AES-256-GCM encrypted backup export/restore, PWA cache reset) plus **Fastboot & A/B Slot Manager** inside both **Memory → OS Build** and **Settings → Updates & Fastboot**.
- **Encrypted Password Manager:** AES-256-GCM + Argon2id vault simulation, biometric/PIN unlock with duress decoy PIN, TRNG password generator, 30s rotating TOTP codes, and clipboard auto-wipe.
- **Sandboxed Play Store, APK Sideloader & Vendor Blob Checker:** Opt-in compatibility layer, 12 installable apps, local `.apk` SHA-256 static audit, and an inline **OEM Vendor Blob Compatibility Checker** backed by `os-build/device/callidus_devices.json`.
- **3D Boot Logo Reveal:** Offline-bundled Three.js PBR Callidus OS boot animation (`ui/boot3d.js`) with tap-to-skip and Replay controls.

### Linux AOSP 15 Build Kit (`os-build/`)
- **Per-Target AOSP Manifests:** Separate manifests for Pixel 8/8 Pro (`shiba`/`husky` → `shusky`), Pixel 9 (`tokay` → `caimito`), and Fairphone 5 (`FP5` → `qcm6490`).
- **Device Config, SELinux & Init:** `AndroidProducts.mk`, `callidus_target.mk` template inheriting real OEM trees, `BoardConfigCallidus.mk` (`armv8-2a` guard for `FP5`, `armv9-a` for Pixel, `SYSTEM_EXT_PRIVATE_SEPOLICY_DIRS`), `callidus_product.mk`, Treble-consistent `callidus_sepolicy.te` (`port_type` + socket perms) + `file_contexts`, and `init.callidus.rc`.
- **Starter Android System Apps (`os-build/android/`):**
  - `CallidusLauncher` — privileged zero-network Kotlin launcher built with pure Android framework Views (no fragile Compose plugin coupling), live package install/uninstall refresh, and real app icons.
  - `CallidusShieldService` — privileged system service and `ShieldActivity` control panel (`AndroidManifest.xml` included) bridging hardware sensor kill-switches, background data status, and StrongBox KeyMint checks behind signature-level permission.
  - `privapp-permissions-callidus.xml` + Soong `prebuilt_etc` `Android.bp`.
- **Optional KeePassDX Source Archive (`KeePassDX-4.6.3.zip`):** Full upstream Gradle/Kotlin source tree at the repo root, paired with `os-build/scripts/02b_build_keepassdx.sh` to compile the `libreRelease` APK and emit a Soong `android_app_import` blueprint on a Linux/JDK host.
- **Hardened Build, Sign & Flash Scripts:** Automated `BoardConfigCallidus.mk` wiring during sync, pre-build validation checks before compilation, SHA-256 verification, array-safe `avb_sign.sh` covering `boot`/`init_boot`/`vendor_boot`/`system`/`system_ext`/`product`/`vendor`, strict `fastboot` codename and `is-userspace=yes` guards, and downloadable build-kit tarball (`GET /api/platform/download-build-kit`).

---

## Honest Scope & Readiness

- **Ready Now (Web Shell / PWA):** Run locally with `npm start` or install directly to a phone's home screen from Android Chrome or iOS Safari.
- **Standalone APK:** Not yet wrapped as a Capacitor/TWA APK of the Callidus web shell. `KeePassDX-4.6.3.zip` is an optional standalone Android source archive that can be compiled with JDK 17+ and the Android SDK.
- **Bootable Custom OS (AOSP 15):** `os-build/` is a validated **source build blueprint**, not a pre-compiled ROM. Compiling and flashing onto physical hardware requires a dedicated Ubuntu 24.04 Linux workstation (32–64 GB RAM, 350+ GB disk), external AOSP/device/kernel trees, proprietary OEM vendor blobs extracted locally from the official factory image, and your own offline RSA-4096 AVB keys. Native background daemons (`callidus_mixnet_daemon`, `callidus_sanitizer_service`) remain disabled stubs in `init.callidus.rc` until implemented.

---

## 1. Run the Interactive Browser Shell

```bash
npm install
npm start
# Open http://localhost:3000
```

Quick PINs on the Lock Screen: `2468` (Unlock) · `9110` (Duress Decoy).

Key build-kit API endpoints:
- `GET /api/platform/artifacts` — inspect all 30 allowlisted `os-build/` artifacts with SHA-256 digests.
- `GET /api/platform/download-build-kit` — download the complete `callidus-os-build-kit.tar.gz` archive (50 entries).
- `GET /api/platform/vendor-check?codename=shiba|husky|tokay|FP5` — check target HAL & vendor extraction requirements.

---

## 2. Build Callidus OS for Physical Hardware (Linux Workstation)

Requirements: **Ubuntu 24.04 LTS**, **32–64 GB RAM**, **350+ GB free NVMe disk**, an unlocked-bootloader ARM64 phone (`shiba`, `husky`, `tokay`, or `FP5`), and the official OEM factory image for your exact device.

```bash
cd os-build

make verify-scripts
make preflight
make sync TARGET=shiba
make vendor TARGET=shiba FACTORY_ZIP=/path/to/official-factory-image.zip

# Optional: compile KeePassDX APK from ../KeePassDX-4.6.3.zip (requires JDK 17+ & ANDROID_HOME)
make keepassdx KEEPASSDX_ZIP=../KeePassDX-4.6.3.zip

make build TARGET=shiba
make sign TARGET=shiba
make flash TARGET=shiba
```

Back up `~/callidus-aosp/keys/<target>/avb.pem` offline before flashing or re-locking a bootloader. See [`os-build/INSTALL.md`](os-build/INSTALL.md) and [`os-build/README.md`](os-build/README.md) for full instructions, troubleshooting, and safety notes.

---

## License

Released under the [MIT License](LICENSE).
