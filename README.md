# Callidus OS `v0.3.0`

> **C**ryptographic **A**nonymity, **L**east-Privilege, **L**ayer-Isolated, **I**mmutable, **D**eterministic, **U**nlinkable **S**andbox

Callidus OS combines a **One UI 9 inspired privacy-first interactive mobile OS shell** (`ui/`, `server.js`, `phone-store.js`) with a **turnkey Linux AOSP build suite** (`os-build/`) for building, signing with your own offline RSA-4096 AVB key, and flashing onto supported unlocked-bootloader ARM64 phones.

> **Honest Scope:** The web app (`npm start`) is an interactive browser simulator for testing the UI, privacy controls, sandboxed Play Store/APK audit workflow, Permissions Manager, Battery Saver, and 3D boot logo reveal. Building a real bootable ROM for physical hardware requires running the included **`os-build/`** pipeline on a dedicated Linux workstation with proprietary OEM vendor blobs extracted locally from official factory images.

---

## Key Features in `v0.3.0`
- **One UI 9 Mobile Shell:** Silk-glass light/dark wallpapers, adaptive lock screen clock styles & widgets, **Now Bar**, **Now Brief**, frosted **Edge Panel**, split **Notifications / Quick Panel** (resizable sliders, independent Dark Mode & dedicated **Battery Saver** toggle), **App Drawer**, offline **Local Finder**, **App Lock**, **Recents** with RAM scrubbing, grouped **Settings**, and toggleable 3-button or gesture navigation.
- **Privacy & Anonymity Hardening:** Verified A/B boot & anti-rollback model, MTE/canary/quarantine memory hardening, amnesic RAM sessions, multi-hop mixnet + cover chaffing, OHTTP DNS, RF/baseband firewall, auto metadata/URL sanitizer, AES-256-GCM vault with crypto-shredding, duress PIN (`9110`), dead-man switch, and lock-screen Biometric / Security Key simulation with haptic feedback & ripples.
- **Dedicated Permissions Manager:** Review pending **Camera**, **Microphone**, and **Location** requests (`Deny / Once / Allow`), toggle global hardware kill-switches, one-tap **Revoke all**, inspect per-app access for both built-in sandboxes and Android/APK apps, and view volatile session history.
- **Linux Kernel Configuration:** Inspect and toggle CPU governor profiles (`schedutil`, `powersave`, `conservative`, `performance`), LSM security hooks (**SELinux**, **AppArmor**, **Lockdown LSM**, **Yama**, **Landlock**), and 10 kernel hardening `sysctl` flags from **Settings → Linux Kernel Config** or `callidus-ctl kernel` in the Terminal.
- **Sandboxed Play Store & APK Sideloader:** Opt-in unprivileged Play compatibility layer, 12 installable Android apps, local `.apk` file picker with Web Crypto SHA-256 hashing & static permission/tracker audit, and runnable sandboxed app windows.
- **3D Boot Logo Reveal:** Offline-bundled Three.js PBR Callidus OS boot animation (`ui/boot3d.js`) with tap-to-skip, WebGL fallback, and Replay controls.
- **Dedicated Linux AOSP Build Suite (`os-build/`):** Preflight check, AOSP `repo` sync, local OEM factory-image vendor blob extraction, hardened ARM64 kernel config merge, SELinux enforcing starter policy, `BoardConfigCallidus.mk`, `callidus_product.mk`, offline RSA-4096 AVB signing (`avb_sign.sh`), and safe interactive `fastboot` flashing scripts.

> **Why Pre-Compiled ARM64 ROMs & OEM Vendor Blobs Are Not Included:** This repository does **not** ship pre-compiled flashable `.img` ROM binaries or proprietary OEM/SoC vendor blobs (modem firmware, Mali/Adreno GPU HALs, camera ISP, Wi-Fi/BT firmware, Titan M2/TEE firmware). Proprietary blobs are copyrighted by hardware manufacturers and must be extracted locally from the official signed factory image for your exact device using `os-build/scripts/02_extract_vendor_blobs.sh`. Building flashable ARM64 ROM images must be done on your own dedicated Linux AOSP workstation (`os-build/`).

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
