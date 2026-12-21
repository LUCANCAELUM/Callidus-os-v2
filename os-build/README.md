# Callidus OS — Dedicated Linux AOSP Build Suite

> **Important:** This directory contains **turnkey Linux AOSP build scripts, hardened kernel configs, SELinux policies, board configs, and offline RSA-4096 AVB signing scripts** for compiling Callidus OS on a dedicated build workstation. Proprietary OEM vendor blobs and pre-compiled ROM binaries are **not** bundled in Git and must be extracted locally from the official factory image for your exact physical phone.

## Workstation Requirements
- **OS:** Ubuntu 24.04 LTS (64-bit Linux)
- **RAM:** 32 GB minimum (64 GB recommended)
- **Storage:** 350+ GB free NVMe SSD
- **Hardware:** Unlocked-bootloader ARM64 phone supporting custom `avb_custom_key` (`shiba`, `husky`, `tokay`, or `FP5`) + USB data cable

## Step-by-Step Build & Flash Workflow

From inside `os-build/`:

```bash
# 0. Verify workstation RAM, disk, CPU cores, and required host tools
make preflight

# 1. Sync AOSP source tree & install Callidus overlays + kernel config
make sync TARGET=shiba

# 2. Extract proprietary vendor drivers/firmware locally from an official OEM factory image
#    (Optionally set EXPECTED_SHA256=<sha256> to enforce digest verification)
make vendor TARGET=shiba FACTORY_ZIP=/path/to/official-factory-image.zip

# 3. Merge hardened ARM64 kernel config & build target-files-package + images
make build TARGET=shiba

# 4. Generate offline RSA-4096 AVB root key, sign vbmeta chain & verify locally (safe dry mode)
make sign TARGET=shiba

# 5. Connect unlocked phone in bootloader/fastboot mode, flash & optionally re-lock
make flash TARGET=shiba
```

## Directory Contents
```text
os-build/
├── Makefile                            # One-command build orchestrator
├── device/callidus_devices.json        # Device matrix & proprietary HAL/blob checklist
├── kernel/callidus_hardened_arm64.config # Hardened ARM64 Linux kernel config fragment
├── aosp/
│   ├── local_manifest.xml              # AOSP repo local manifest
│   ├── callidus_product.mk             # Read-only EROFS & hardened system properties
│   ├── BoardConfigCallidus.mk          # A/B updates, AVB 2.0 & kernel cmdline hardening
│   └── callidus_sepolicy.te            # Starter SELinux enforcing domain isolation policy
├── bootloader/
│   └── avb_sign.sh                     # Offline RSA-4096 AVB key & vbmeta signer
└── scripts/
    ├── 00_preflight_host.sh            # Host RAM/disk/tool validator
    ├── 01_sync_aosp.sh                 # AOSP sync & overlay installer
    ├── 02_extract_vendor_blobs.sh      # OEM factory image SHA-256 check & blob extractor
    ├── 03_build_kernel_and_rom.sh      # Kernel config merge & AOSP ROM build
    └── 04_sign_and_flash.sh            # Safe AVB signing & interactive fastboot flasher
```

## Safety Notes
- **Back up your keys:** Store `~/callidus-aosp/keys/<target>/avb.pem` offline. Losing it prevents signing future updates for your locked device.
- **Never commit `vendor/` or `keys/`:** Add both to `.gitignore` on your build workstation.
- **Verify boot before locking:** Only type `LOCK` in `04_sign_and_flash.sh` after verifying the signed images boot cleanly on your hardware.
- **Check scripts anytime:** Run `make verify-scripts` to run `bash -n` and JSON validation.
