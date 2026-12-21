# Callidus OS — Target AOSP & Linux Build Blueprint

> **Important:** This directory contains **build-host source configurations, device manifests, and AVB signing scripts** for compiling a real Android Open Source Project (AOSP) build on a dedicated Linux workstation. No pre-compiled ARM64 kernel binaries or proprietary SoC vendor blobs are included or flashed from the browser simulator.

## Build Workstation Requirements
- **OS:** Ubuntu 24.04 LTS (x86_64)
- **RAM:** 32 GB minimum (64 GB recommended for Chromium/WebView builds)
- **Storage:** 350+ GB free NVMe SSD
- **Tools:** `repo`, `git`, `python3`, `clang`, `openssl`, `avbtool`, `adb`, `fastboot`
- **Target Hardware:** Unlocked-bootloader ARM64 device supporting custom `avb_custom_key` verified boot (see `device/callidus_devices.json`)

## Files in This Blueprint
- `device/callidus_devices.json` — Target SoC/device matrix, kernel branches, and proprietary vendor HAL/blob checklist
- `kernel/callidus_hardened_arm64.config` — Hardened Linux ARM64 kernel config fragment (MTE, BTI, PAC, zero-on-alloc/free, dm-verity, lockdown LSM, loadable modules disabled)
- `aosp/local_manifest.xml` — AOSP `repo` local manifest blueprint
- `aosp/callidus_product.mk` — Read-only `erofs` partition layout, SELinux enforcing, and hardened allocator product makefile
- `bootloader/avb_sign.sh` — RSA-4096 AVB root-of-trust key generation, `vbmeta.img` signing, `avb_pkmd.bin` creation, and hardware bootloader re-locking workflow

## High-Level Build Flow (Linux Host)
1. Sync AOSP + `aosp/local_manifest.xml` with `repo init` & `repo sync -j$(nproc)`.
2. Extract proprietary vendor drivers/firmware from the official signed factory image for your exact device build using `adevtool` or `extract-files.sh`.
3. Merge `kernel/callidus_hardened_arm64.config` into the device GKI/kernel defconfig and build signed boot images.
4. Build the target (`lunch callidus_<device>-user && m target-files-package`).
5. Run `bootloader/avb_sign.sh <device> <target_files.zip>` to sign images with your own offline RSA-4096 AVB key.
6. Flash `avb_pkmd.bin` with `fastboot flash avb_custom_key avb_pkmd.bin` and lock the bootloader (`fastboot flashing lock`).
