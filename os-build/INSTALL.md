# Callidus OS — Linux Build & Hardware Install Guide

This directory contains the AOSP 15 build blueprint, hardened kernel fragment, SELinux policy, AVB signing script, and starter system apps (`CallidusLauncher` and `CallidusShieldService`). Compiling a bootable ARM64 ROM requires a dedicated Linux workstation and cannot run inside a browser sandbox.

## 1. Workstation Requirements
- Ubuntu 24.04 LTS (64-bit Linux)
- 32–64 GB RAM (64 GB strongly recommended)
- 350+ GB free NVMe SSD space
- Official OEM signed factory image for your exact phone codename: `shiba` (Pixel 8), `husky` (Pixel 8 Pro), `tokay` (Pixel 9), or `FP5` (Fairphone 5)

## 2. Step-by-Step Build & Flash Sequence
Run all commands from inside `os-build/`:

1. **Check host tools, RAM, and disk**
   - `make preflight`
2. **Validate all scripts, XML manifests, and blueprints**
   - `make verify-scripts`
3. **Sync AOSP 15, stage Callidus overlays, and wire `BoardConfigCallidus.mk`**
   - `make sync TARGET=shiba`
   - If the target OEM device tree was not yet present during sync, append `include device/callidus/common/BoardConfigCallidus.mk` to your device's `BoardConfig.mk` after vendor extraction.
4. **Extract proprietary OEM vendor blobs locally** (never commit `vendor/` to Git)
   - `make vendor TARGET=shiba FACTORY_ZIP=/path/to/official-factory-image.zip`
   - Set `EXPECTED_SHA256=<oem_sha256>` beforehand to enforce checksum verification.
5. **Optional — Build KeePassDX APK from source archive** (requires JDK 17+ and `ANDROID_HOME`)
   - `make keepassdx KEEPASSDX_ZIP=../KeePassDX-4.6.3.zip`
   - Uncomment `KeePassDX` in `device/callidus/common/callidus_product.mk` once built and signed.
6. **Compile hardened kernel config and AOSP images**
   - `make build TARGET=shiba`
7. **Generate offline RSA-4096 AVB keys and sign partition images**
   - `make sign TARGET=shiba`
   - Back up `~/callidus-aosp/keys/shiba/avb.pem` offline immediately. Losing this key prevents future signed updates without wiping user data.
8. **Flash onto an unlocked device in bootloader/fastboot mode**
   - Back up all personal data first; flashing wipes the device.
   - `make flash TARGET=shiba`
   - Reboot and confirm normal boot, calls, Wi-Fi, camera, and Callidus Shield before re-locking the bootloader.

## 3. Troubleshooting Notes
- If Soong reports missing APIs or SELinux `neverallow` conflicts on a newer AOSP tag, inspect the exact error in `out/error.log` against `device/callidus/common/sepolicy/callidus_sepolicy.te` and `packages/apps/Callidus*`.
- For Fairphone 5 (`FP5`), verify the exact upstream kernel branch tag in `aosp/manifests/local_manifest_FP5.xml` and confirm custom AVB key locking support before running `fastboot flashing lock`.
- Native background daemons (`callidus_mixnet_daemon`, `callidus_sanitizer_service`) are intentionally disabled stubs in `init.callidus.rc` until their binaries are implemented and added to `PRODUCT_PACKAGES`.
