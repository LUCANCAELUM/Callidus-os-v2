# Callidus OS — Dedicated Linux AOSP 15 Build Suite

> **Important:** This directory contains **Linux AOSP 15 build scripts, per-target manifests, hardened kernel config, SELinux policy, board/product makefiles, starter Android system apps, and offline RSA-4096 AVB signing scripts**. Proprietary OEM vendor blobs and pre-compiled ROM binaries are **not** bundled and must be extracted locally from the official factory image for your exact physical phone.

See [`INSTALL.md`](INSTALL.md) for the full step-by-step build, key-backup, flashing, and troubleshooting guide.

## Workstation Requirements
- **OS:** Ubuntu 24.04 LTS (64-bit Linux)
- **RAM:** 32 GB minimum (64 GB recommended)
- **Storage:** 350+ GB free NVMe SSD
- **Hardware:** Unlocked-bootloader ARM64 phone (`shiba`, `husky`, `tokay`, or `FP5`) + USB data cable
- **Optional (for KeePassDX):** JDK 17+ and Android SDK (`ANDROID_HOME` or `ANDROID_SDK_ROOT`)

## Step-by-Step Build & Flash Workflow

From inside `os-build/`:

```bash
# 0. Verify scripts, XML manifests, blueprints & workstation resources
make verify-scripts
make preflight

# 1. Sync AOSP 15 using the per-target manifest, stage Callidus apps & wire BoardConfigCallidus.mk
make sync TARGET=shiba

# 2. Extract proprietary vendor drivers/firmware locally from an official OEM factory image
#    (Optionally set EXPECTED_SHA256=<sha256> to enforce digest verification)
make vendor TARGET=shiba FACTORY_ZIP=/path/to/official-factory-image.zip

# 2b. Optional — build KeePassDX libreRelease APK from ../KeePassDX-4.6.3.zip
#     Uncomment KeePassDX in device/callidus/common/callidus_product.mk once built and signed
make keepassdx KEEPASSDX_ZIP=../KeePassDX-4.6.3.zip

# 3. Validate staged tree, merge hardened ARM64 kernel config & build target-files + images
make build TARGET=shiba

# 4. Generate offline RSA-4096 AVB key, sign vbmeta chain & verify locally (safe dry mode)
make sign TARGET=shiba

# 5. Connect unlocked phone in bootloader/fastboot mode, flash & optionally re-lock
make flash TARGET=shiba
```

## Directory Contents
```text
os-build/
├── Makefile                               # Build orchestrator (+ bundle & verify-scripts)
├── INSTALL.md                             # Detailed Linux build & flashing runbook
├── README.md                              # Overview & directory map
├── device/callidus_devices.json           # Target matrix & proprietary HAL/blob checklist
├── kernel/callidus_hardened_arm64.config  # Hardened ARM64 Linux kernel config fragment
├── aosp/
│   ├── AndroidProducts.mk                 # Lunch target registration (user/userdebug)
│   ├── BoardConfigCallidus.mk             # A/B, EROFS, AVB 2.0, arch guards & sepolicy dir
│   ├── callidus_product.mk                # Properties, init copy & starter PRODUCT_PACKAGES
│   ├── callidus_target.mk                 # Per-device template inheriting OEM device trees
│   ├── callidus_sepolicy.te               # Starter SELinux enforcing rules (system_ext private)
│   ├── file_contexts                      # Matching /system/bin daemon executable labels
│   ├── init.callidus.rc                   # Boot sysctl hardening & disabled daemon stubs
│   ├── local_manifest.xml                 # Deprecated note (points to per-target manifests)
│   └── manifests/
│       ├── local_manifest_shiba_husky.xml # Pixel 8 / 8 Pro (kernel/google/shusky)
│       ├── local_manifest_tokay.xml       # Pixel 9 (kernel/google/caimito)
│       └── local_manifest_FP5.xml         # Fairphone 5 (kernel/fairphone/qcm6490)
├── android/
│   ├── Android.bp                         # prebuilt_etc module for privapp allowlist
│   ├── privapp-permissions-callidus.xml   # Least-privilege allowlist for Callidus packages
│   ├── CallidusLauncher/                  # Privileged zero-network Kotlin HOME launcher
│   └── CallidusShieldService/             # Privileged security service & ShieldActivity UI
├── bootloader/
│   └── avb_sign.sh                        # Offline RSA-4096 AVB key & vbmeta chain signer
└── scripts/
    ├── 00_preflight_host.sh               # Host RAM/disk/tool validator
    ├── 01_sync_aosp.sh                    # Per-target sync, app staging & BoardConfig wiring
    ├── 02_extract_vendor_blobs.sh         # OEM factory image SHA-256 check & blob extractor
    ├── 02b_build_keepassdx.sh             # Optional Gradle builder for KeePassDX-4.6.3.zip
    ├── 03_build_kernel_and_rom.sh         # Pre-build validation, kernel merge & ROM build
    └── 04_sign_and_flash.sh               # Strict product/hash checks & interactive flasher
```

## Safety Notes
- **Back up your keys:** Store `~/callidus-aosp/keys/<target>/avb.pem` offline immediately. Losing it prevents signing future updates for your locked device.
- **Never commit `vendor/` or `keys/`:** Add both to `.gitignore` on your build workstation.
- **Verify boot before locking:** Only type `LOCK` in `04_sign_and_flash.sh` after confirming the signed OS boots and cellular/Wi-Fi/camera work cleanly. For Fairphone 5 (`FP5`), verify custom AVB key locking support before locking.
- **Create a distributable tarball anytime:** Run `make bundle` to produce `callidus-os-build-kit.tar.gz` and its `.sha256` checksum.
