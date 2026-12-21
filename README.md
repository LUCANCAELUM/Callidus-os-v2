# Callidus OS `v0.3.0`

> **C**ryptographic **A**nonymity, **L**east-Privilege, **L**ayer-Isolated, **I**mmutable, **D**eterministic, **U**nlinkable **S**andbox

Callidus OS combines a **privacy-first interactive mobile OS shell** (`ui/`, `server.js`, `phone-store.js`) with a **turnkey Linux AOSP build suite** (`os-build/`) for building, signing with your own offline RSA-4096 AVB key, and flashing onto supported unlocked-bootloader ARM64 phones.

---

## 📸 System UI Snippets & Screenshots

### 1. Lock Screen & Mobile Shell
> *Featuring glassmorphic lock widgets, privacy status pill, notification threads, now playing bar, and silk-glass typography.*

![Callidus OS Lock Screen & Shell](src/assets/images/callidus_os_ui_showcase_1797856310232.jpg)

### 2. Linux Kernel Configuration & CPU Frequency Scaling
> *Interactive prime/efficiency clock curves, live thermal throttle visualizer, governor profile selector, LSM security hooks, and hardening sysctl flags.*

![Callidus OS Kernel Config](src/assets/images/callidus_os_settings_kernel_1797856323910.jpg)

---

## Key Features in `v0.3.0`
- **Mobile Shell & Gesture Architecture:** Unified 60fps pointer-driven gesture controller, predictive edge-back left/right swipes with directional arrow puck, shared-element icon-to-window hero morphing, Gesture Pill drag-to-home/recents/scrubbing, and 3-button parity.
- **Spring-Physics & Fluid Blur Edge Panel:** Handle slide-out interaction with damped spring physics, elastic overshoot, staggered app/tool tile entrances, and progressive backdrop blur scrim.
- **Split Notifications & Quick Panel Shade:** Independent pull-down zones, horizontal swipe switching, grouped notification cards with inline quick replies and sweep dismiss, and resizable brightness/volume sliders with live percentage glow.
- **Every Android Settings Category:** Complete Android settings architecture including Display & Wallpaper, Sound & Vibration, Battery & Saver, Storage & Memory, Network & Internet, Connected Devices, Apps & Notifications, Lock Screen & Security, Privacy & Permissions, Play Store & APK, Accessibility, Linux Kernel Config, System & Developer, and About OS with live search.
- **Dedicated Permissions Manager:** Review pending **Camera**, **Microphone**, and **Location** requests (`Deny / Once / Allow`), global hardware kill-switches, one-tap **Revoke all**, and volatile session history.
- **Linux Kernel Configuration & Live dmesg Decoder:** Interactive CPU frequency scaling graph & thermal throttle visualizer, governor selector (`schedutil`, `powersave`, conservative, `performance`), LSM security hooks (**SELinux**, **AppArmor**, **Lockdown**, **Yama**, **Landlock**), 10 kernel hardening `sysctl` flags, and live arm64 `dmesg` tail viewer with automated MTE tag check fault panic stacktrace decoder.
- **Real-Time Cryptographic Packet Inspection & Netfilter Firewall:** Telemetry stream monitoring Curve25519 sealed payloads, OHTTP-HPKE frames, Poisson cover chaff bursts, and netfilter rules blocking clearnet telemetry and unencapsulated baseband leaks.
- **Encrypted Biometric Password Manager:** Zero-knowledge AES-256-GCM + Argon2id vault sync, Touch ID / biometric unlock with duress PIN decoy protection, hardware TRNG password generator, 30-second live rotating TOTP 2FA authenticator codes, and 15-second clipboard auto-wipe countdown.
- **Fluid 3D Glassmorphic Card Tilting:** Device gyroscope and pointer-driven perspective depth tilting across phone stages with reduced-motion support.
- **Sandboxed Play Store & APK Sideloader:** Opt-in unprivileged Play compatibility layer, 12 installable Android apps, local `.apk` file picker with Web Crypto SHA-256 hashing & static permission/tracker audit.
- **3D Boot Logo Reveal:** Offline-bundled Three.js PBR Callidus OS boot animation (`ui/boot3d.js`) with tap-to-skip and Replay controls.
- **Dedicated Linux AOSP Build Suite (`os-build/`):** Preflight check, AOSP `repo` sync, local OEM factory-image vendor blob extraction, hardened ARM64 kernel config merge, SELinux enforcing starter policy, offline RSA-4096 AVB signing (`avb_sign.sh`), and safe interactive `fastboot` flashing scripts.

> **Honest Scope:** The web app (`npm start`) is an interactive browser simulator for testing the UI, privacy controls, kernel config, and sandboxed apps. Building a real bootable ROM for physical hardware requires running the included **`os-build/`** pipeline on a dedicated Linux workstation with proprietary OEM vendor blobs extracted locally from official factory images.

---

## 1. Run the Interactive Browser Shell

```bash
npm install
npm start
# Open http://localhost:3000
```

Quick PINs in the Lock Screen: `2468` (Unlock) · `9110` (Duress Decoy).

---

## 2. Build Callidus OS for Physical Hardware (Linux Workstation)

Requirements: **Ubuntu 24.04 LTS**, **32–64 GB RAM**, **350+ GB free NVMe disk**, an unlocked-bootloader ARM64 phone (`shiba`, `husky`, `tokay`, or `FP5`), and the official OEM factory image for extracting proprietary vendor blobs locally.

```bash
git clone https://github.com/<your-username>/Callidus-os-v2.git
cd Callidus-os-v2/os-build

make verify-scripts
make preflight
make sync TARGET=shiba
make vendor TARGET=shiba FACTORY_ZIP=/path/to/official-factory-image.zip
make build TARGET=shiba
make sign TARGET=shiba
make flash TARGET=shiba
```

See [`os-build/README.md`](os-build/README.md) for full details, HAL checklists, and bootloader safety notes.

---

## License
Released under the [MIT License](LICENSE).
