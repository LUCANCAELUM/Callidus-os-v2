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

## 1. Quick Start — Run & Install the Web Shell (PWA)

No bootloader unlocking or Linux build machine is needed to try the Callidus OS interface on your phone.

### Run the server locally
```bash
npm install
npm start
# Open http://localhost:3000
```

Quick Lock Screen PINs: `2468` (Unlock) · `9110` (Duress Decoy).

### Install onto a phone home screen (PWA)
Open your hosted HTTPS URL (or LAN HTTPS URL) in your mobile browser:

- **Android (Chrome):**
  1. Tap the in-app **Install App** button (in the top bar or **Settings → System, Backup & Install**), or open Chrome's **⋮** menu.
  2. Choose **Install app** / **Add to Home screen**.
  3. Confirm — Callidus OS opens full-screen as an installed app with offline shell caching.
- **iOS / iPadOS (Safari):**
  1. Tap the **Share** button (square with upward arrow).
  2. Scroll down and tap **Add to Home Screen**.
  3. Tap **Add** to launch Callidus OS from your home screen.

> Installing the PWA only installs the interactive web shell. It does not replace Android/iOS or control real kernel, firewall, or fastboot hardware.

---

## 2. Build & Install Full Callidus OS (AOSP 15) on a Physical Phone

### Supported Targets

| Device | Codename (`TARGET`) | SoC / Arch | Kernel Tree | Blob Tool |
| --- | --- | --- | --- | --- |
| Google Pixel 8 | `shiba` | Tensor G3 (`armv9-a`) | `kernel/google/shusky` | `adevtool` |
| Google Pixel 8 Pro | `husky` | Tensor G3 (`armv9-a`) | `kernel/google/shusky` | `adevtool` |
| Google Pixel 9 | `tokay` | Tensor G4 (`armv9-a`) | `kernel/google/caimito` | `adevtool` |
| Fairphone 5 | `FP5` | Qualcomm QCM6490 (`armv8-2a`) | `kernel/fairphone/qcm6490` | `extract-files.sh` |

### Workstation Requirements
- **OS:** Ubuntu 24.04 LTS (64-bit Linux — bare metal or Linux VM; WSL2 is not recommended for large AOSP builds)
- **RAM:** 32 GB minimum (**64 GB recommended**; if using 32 GB, configure at least 32 GB swap)
- **Storage:** **350+ GB free NVMe SSD** (450+ GB recommended if keeping multiple targets)
- **Cable:** High-quality USB data cable (avoid charging-only cables and unpowered USB hubs)
- **Official OEM Factory Image:** Signed zip matching your exact device codename

---

### Step 1 — Install Build Tools on Ubuntu 24.04

```bash
sudo apt update && sudo apt install -y \
  git-core gnupg flex bison build-essential zip curl zlib1g-dev \
  libc6-dev-i386 x11proto-core-dev libx11-dev lib32z1-dev libgl1-mesa-dev \
  libxml2-utils xsltproc unzip fontconfig python3 jq openssl clang lld \
  adb fastboot nodejs npm openjdk-17-jdk

# Install Google's AOSP repo launcher
mkdir -p ~/.local/bin
curl -s https://storage.googleapis.com/git-repo-downloads/repo -o ~/.local/bin/repo
chmod +x ~/.local/bin/repo
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc

# Configure Git identity (required by `repo init`)
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

*(Optional — if your workstation has 32 GB RAM, add a 32 GB swapfile to prevent out-of-memory kills during Soong linking.)*

---

### Step 2 — Get the `os-build/` Kit & Verify Prerequisites

Either clone the repository **or** download `callidus-os-build-kit.tar.gz` from **Memory → OS Build** (or `GET /api/platform/download-build-kit`) and extract it:

```bash
# If using the downloaded build-kit tarball:
tar -xzf callidus-os-build-kit.tar.gz
cd os-build

# Verify all scripts, XML manifests, JSON device matrix, and starter apps
make verify-scripts

# Verify Ubuntu host RAM, disk space, CPU cores, and required CLI tools
make preflight
```

Fix any `MISSING` tools or disk/RAM warnings reported by `make preflight` before continuing.

---

### Step 3 — Prepare & Unlock Your Phone (Wipes All User Data)

1. **Back up everything** on the phone (photos, messages, 2FA seeds, contacts). Unlocking the bootloader performs a factory reset.
2. On the phone, open **Settings → About phone** and tap **Build number** 7 times to enable **Developer options**.
3. Open **Settings → System → Developer options** and enable:
   - **OEM unlocking**
   - **USB debugging**
4. Connect the phone to your Linux workstation via USB and approve the RSA debugging prompt on the phone screen.
5. Reboot into the bootloader and verify identity:
   ```bash
   adb devices
   adb reboot bootloader
   fastboot devices
   fastboot getvar product
   ```
   Confirm the printed `product:` value matches your exact target (`shiba`, `husky`, `tokay`, or `FP5`).
6. Unlock the bootloader:
   ```bash
   fastboot flashing unlock
   ```
   Use the volume buttons on the phone to highlight **Unlock the bootloader** and press the Power button to confirm.

*(For Fairphone 5, follow Fairphone's official bootloader unlock code portal first if OEM unlocking requires an unlock code.)*

---

### Step 4 — Download & Verify the Official OEM Factory Image

Download the official signed factory image zip for your exact codename from Google (for Pixel `shiba`/`husky`/`tokay`) or Fairphone (for `FP5`). Record its SHA-256 digest:

```bash
sha256sum /path/to/official-factory-image.zip
```

Keep this checksum for Step 6 so the extraction script verifies integrity before unpacking vendor blobs.

---

### Step 5 — Sync AOSP 15 & Stage Callidus OS Overlays

Set your target codename (replace `shiba` with `husky`, `tokay`, or `FP5`):

```bash
export TARGET=shiba
export WORK_DIR="$HOME/callidus-aosp"
export AOSP_TAG="android-15.0.0_r5"

make sync TARGET="$TARGET" WORK_DIR="$WORK_DIR" AOSP_TAG="$AOSP_TAG"
```

What this script does automatically:
- Installs the matching per-target local manifest into `$WORK_DIR/.repo/local_manifests/callidus.xml`.
- Runs `repo init` and `repo sync` (downloads ~200–350 GB; expect 1–3+ hours depending on connection speed).
- Copies `AndroidProducts.mk`, `callidus_product.mk`, `BoardConfigCallidus.mk`, `init.callidus.rc`, `callidus_sepolicy.te`, `file_contexts`, and `callidus_hardened_arm64.config` into `$WORK_DIR/device/callidus/common/`.
- Generates `$WORK_DIR/device/callidus/common/callidus_${TARGET}.mk` inheriting the real OEM hardware makefile.
- Appends `include device/callidus/common/BoardConfigCallidus.mk` into your device's `BoardConfig.mk` if already present.
- Copies `CallidusLauncher`, `CallidusShieldService` (with `AndroidManifest.xml` and `ShieldActivity`), and `CallidusPermissions` into `$WORK_DIR/packages/apps/`.

> **Note:** If `01_sync_aosp.sh` prints a warning that the device `BoardConfig.mk` was not found yet (common before `adevtool` runs), complete Step 6 first and then add `include device/callidus/common/BoardConfigCallidus.mk` to the generated device `BoardConfig.mk`.

---

### Step 6 — Extract Proprietary OEM Vendor Blobs Locally

Proprietary radio, GPU, camera, Wi-Fi, audio DSP, and TEE firmware blobs are copyrighted by the OEM and must **never** be committed to Git. Extract them locally:

```bash
EXPECTED_SHA256="<paste_official_sha256_here>" \
  make vendor TARGET="$TARGET" WORK_DIR="$WORK_DIR" \
  FACTORY_ZIP=/path/to/official-factory-image.zip
```

- For **Pixel (`shiba`, `husky`, `tokay`)**: runs `vendor/adevtool/bin/run generate-all`.
- For **Fairphone 5 (`FP5`)**: unpacks the factory archive and invokes `device/fairphone/FP5/extract-files.sh` if present in your synced tree (otherwise copy extracted vendor images into `vendor/fairphone/FP5/`).
- Confirm the `BoardConfigCallidus.mk` include line exists in your device's `BoardConfig.mk` before building:
  ```bash
  grep -rn "BoardConfigCallidus.mk" "$WORK_DIR/device/"
  ```

---

### Step 7 — Optional: Compile & Bundle KeePassDX

If you want `KeePassDX` pre-installed from the bundled `KeePassDX-4.6.3.zip` Gradle/Kotlin source tree, make sure **Android SDK** (`ANDROID_HOME` or `ANDROID_SDK_ROOT`) and **JDK 17+** are installed, then run:

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
make keepassdx WORK_DIR="$WORK_DIR" KEEPASSDX_ZIP=../KeePassDX-4.6.3.zip
```

This builds `:app:assembleLibreRelease`, writes `$WORK_DIR/packages/apps/KeePassDX/KeePassDX.apk` plus a `.sha256` checksum, and generates a Soong `android_app_import` `Android.bp`. If the resulting APK is unsigned, sign it with your release keystore (or switch `presigned: true` to `certificate: "platform"` in `packages/apps/KeePassDX/Android.bp`), then uncomment `PRODUCT_PACKAGES += KeePassDX` inside `$WORK_DIR/device/callidus/common/callidus_product.mk`.

---

### Step 8 — Build the Hardened Kernel Config & AOSP 15 Images

```bash
make build TARGET="$TARGET" WORK_DIR="$WORK_DIR"
```

What this step does:
1. Validates all staged Callidus device files, SELinux policy/contexts, `vendor/` blobs, and starter Android modules before starting a multi-hour build.
2. Merges `kernel/callidus_hardened_arm64.config` onto `gki_defconfig` using `LLVM=1 LLVM_IAS=1`.
3. Runs `lunch callidus_${TARGET}-user` and `m target-files-package otatools-package`.
4. Stages `boot.img`, `init_boot.img`, `vendor_boot.img`, `system.img`, `vendor.img`, `product.img`, and `system_ext.img` into `$WORK_DIR/out/callidus-release-${TARGET}/` and generates `SHA256SUMS`.

Expect **2–6 hours** on a first full build (much faster on incremental rebuilds).

---

### Step 9 — Generate Offline RSA-4096 AVB Keys & Sign Images (Safe Dry Run)

```bash
make sign TARGET="$TARGET" WORK_DIR="$WORK_DIR"
```

What this step produces in `$WORK_DIR/out/callidus-release-${TARGET}/`:
- `$WORK_DIR/keys/${TARGET}/avb.pem` — your private RSA-4096 root-of-trust key (`chmod 600`).
- `avb_pkmd.bin` & `avb_pkmd.sha256` — public key metadata flashed into `avb_custom_key`.
- `vbmeta.img` — signed AVB 2.0 chain including descriptors from `boot`, `init_boot`, `vendor_boot`, `system`, `system_ext`, `product`, and `vendor` (verified immediately with `avbtool verify_image`).
- Updated `SHA256SUMS` covering every `.img` and `avb_pkmd.bin`.

**Critical — Back up your signing key offline right now:**
Copy `$WORK_DIR/keys/${TARGET}/avb.pem` to two encrypted offline backups (e.g., offline USB drives in separate safe locations). **If you lose this key after locking the bootloader, you cannot sign updates for your device without wiping all user data.**

---

### Step 10 — Flash Signed Callidus OS onto the Phone

1. Boot the unlocked phone into **bootloader/fastboot mode** (`adb reboot bootloader`, or hold **Power + Volume Down** while powering on).
2. Confirm the computer detects it:
   ```bash
   fastboot devices
   ```
3. Run the interactive flasher:
   ```bash
   make flash TARGET="$TARGET" WORK_DIR="$WORK_DIR"
   ```
4. What `04_sign_and_flash.sh` enforces and runs:
   - Verifies `vbmeta.img`, `avb_pkmd.bin`, and `SHA256SUMS`.
   - Reads `fastboot getvar product` and **aborts immediately** if it does not strictly match `TARGET` (prevents bricking).
   - Prompts you to type `yes` before erasing/flashing.
   - Flashes `boot`, `init_boot`, `vendor_boot`, and `vbmeta` to `--slot=all`.
   - Replaces `avb_custom_key` with your `avb_pkmd.bin`.
   - Reboots into userspace **`fastbootd`**, confirms `is-userspace=yes`, then flashes logical dynamic partitions (`system`, `vendor`, `product`, `system_ext`).
   - Sets active slot to `a` (`fastboot --set-active=a`) and wipes userdata (`fastboot -w`).
5. **Leave the bootloader unlocked on first boot.** Decline the immediate `LOCK` prompt until Step 11 passes.

---

### Step 11 — First-Boot Verification & Optional Bootloader Re-Lock

1. Reboot the phone: `fastboot reboot` (first boot takes 1–3 minutes).
2. Verify all essential hardware functions:
   - **Callidus Launcher** loads as the home screen and launches installed apps.
   - Tap **Shield** → confirm **Callidus Shield** opens, microphone/camera hardware kill-switches toggle cleanly, and StrongBox status displays without crashing.
   - Verify **cellular calls/SMS**, **Wi-Fi**, **Bluetooth**, **camera**, **audio**, **GPS**, and **USB charging**.
3. Only after everything works cleanly, reboot back into bootloader mode and re-lock for hardware Verified Boot (Yellow state on Pixel):
   ```bash
   adb reboot bootloader
   fastboot flashing lock
   ```
   Confirm on the device screen (re-locking performs one final factory wipe). On Fairphone 5 (`FP5`), verify custom AVB key locking support in your firmware release before running `fastboot flashing lock`.

---

## Troubleshooting & Recovery

| Symptom | Likely Cause & Fix |
| --- | --- |
| Build killed unexpectedly (`Killed` / exit 137) | Out of RAM during Soong linking. Add a 32 GB swapfile or lower parallelism (`JOBS=4 make build TARGET=...`). |
| `03_build_kernel_and_rom.sh` says `Vendor blobs directory not found` | Step 6 was skipped or extracted to a different `WORK_DIR`. Re-run `make vendor` with matching `WORK_DIR`. |
| `BoardConfigCallidus.mk` warning in sync/build | OEM device tree wasn't present until after `adevtool`. Append `include device/callidus/common/BoardConfigCallidus.mk` to your device's `BoardConfig.mk`. |
| SELinux `neverallow` or Soong API compile error | AOSP tag drift. Inspect `$WORK_DIR/out/error.log` against `device/callidus/common/sepolicy/callidus_sepolicy.te` or `packages/apps/Callidus*`. |
| `fastboot` shows `no permissions` | Missing udev rules on Linux. Install `android-sdk-platform-tools-common` (or run fastboot with proper USB udev rules for Google/Fairphone vendor IDs) and replug the cable. |
| `is-userspace='no'` abort before flashing `system` | Device failed to transition into `fastbootd`. Confirm USB data cable works, run `fastboot reboot fastboot` manually, wait for the recovery-style fastbootd screen, and re-check `fastboot getvar is-userspace`. |
| Device fails to boot or you want stock Android back | While unlocked (or after `fastboot flashing unlock`), flash the **official OEM factory image** using Google's `flash-all.sh` / Fairphone's official installer, confirm stock boots, and run `fastboot erase avb_custom_key` before re-locking to stock. |

### Key Build-Kit API Endpoints & Verification
- `npm test` — run the automated API verification suite (`tests/api.test.mjs`) covering profiles, auth, post-quantum vault, audit timeline, sensors, CPU quotas, and build-kit integrity.
- `make -C os-build test-daemons` — compile and self-test the C11 starter daemons (`callidus_mixnet_daemon` and `callidus_sanitizer_service`) locally.
- `GET /api/profiles` · `POST /api/profiles/switch` · `POST /api/profiles/update` · `POST /api/profiles/burner/wipe` — manage isolated **Personal**, **Work**, and **Burner** profiles.
- `GET /api/platform/artifacts` — inspect all 35 allowlisted `os-build/` files with SHA-256 digests.
- `GET /api/platform/download-build-kit` — download `callidus-os-build-kit.tar.gz`.
- `GET /api/platform/vendor-check?codename=shiba|husky|tokay|FP5` — inspect target HAL & vendor extraction requirements.

See [`os-build/INSTALL.md`](os-build/INSTALL.md), [`os-build/APK_WRAPPER_GUIDE.md`](os-build/APK_WRAPPER_GUIDE.md), and [`os-build/README.md`](os-build/README.md) for the condensed Linux runbook, standalone TWA/Capacitor APK guide, and directory map.

---

## License

Released under the [MIT License](LICENSE).
