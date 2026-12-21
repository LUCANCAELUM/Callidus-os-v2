#!/usr/bin/env bash
# Callidus OS — Step 4: Sign Images with Offline RSA-4096 AVB Key & Flash via Fastboot
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OS_BUILD_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
WORK_DIR="${WORK_DIR:-$HOME/callidus-aosp}"
TARGET="${1:-shiba}"
MODE="${2:-sign}" # "sign" (default, safe) or "flash" (requires attached unlocked phone)
OUT_DIR="${OUT_DIR:-${WORK_DIR}/out/callidus-release-${TARGET}}"
export KEY_DIR="${KEY_DIR:-${WORK_DIR}/keys/${TARGET}}"

if [[ ! -d "$OUT_DIR" ]]; then
  echo "ERROR: Release directory not found: ${OUT_DIR}" >&2
  echo "Run 03_build_kernel_and_rom.sh ${TARGET} first." >&2
  exit 1
fi

echo "=== Signing Callidus OS (${TARGET}) with offline RSA-4096 AVB key ==="
"${OS_BUILD_DIR}/bootloader/avb_sign.sh" "$TARGET" "$OUT_DIR"

if [[ "$MODE" != "flash" ]]; then
  echo "Signing complete (dry/safe mode)."
  echo "When your unlocked ${TARGET} phone is connected in bootloader/fastboot mode, run:"
  echo "  $0 ${TARGET} flash"
  exit 0
fi

echo "=== Checking connected fastboot device ==="
DEVICE_LINE="$(fastboot devices | head -n 1 || true)"
if [[ -z "$DEVICE_LINE" ]]; then
  echo "ERROR: No device detected in fastboot mode. Boot into bootloader and retry." >&2
  exit 1
fi
echo "Detected device: ${DEVICE_LINE}"

read -r -p "Flash signed Callidus OS images onto ${TARGET} (${DEVICE_LINE})? This erases user data! [yes/NO]: " CONFIRM
if [[ "$CONFIRM" != "yes" ]]; then
  echo "Aborted by user."
  exit 0
fi

echo "Flashing A/B partitions and custom AVB root-of-trust key..."
for part in boot init_boot vendor_boot; do
  if [[ -f "${OUT_DIR}/${part}.img" ]]; then
    fastboot flash --slot=all "$part" "${OUT_DIR}/${part}.img"
  fi
done
fastboot flash --slot=all vbmeta "${OUT_DIR}/vbmeta.img"
fastboot erase avb_custom_key
fastboot flash avb_custom_key "${OUT_DIR}/avb_pkmd.bin"
fastboot reboot fastboot

for part in system vendor product system_ext; do
  if [[ -f "${OUT_DIR}/${part}.img" ]]; then
    fastboot flash "$part" "${OUT_DIR}/${part}.img"
  fi
done

read -r -p "Re-lock bootloader now to enforce hardware Verified Boot (Yellow state)? Only type 'LOCK' if boot verified cleanly: " LOCK_CONFIRM
if [[ "$LOCK_CONFIRM" == "LOCK" ]]; then
  fastboot flashing lock
else
  echo "Leaving bootloader unlocked. Lock manually later with: fastboot flashing lock"
fi
