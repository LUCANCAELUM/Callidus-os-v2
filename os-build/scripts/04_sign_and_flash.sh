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

echo "=== Verifying signed artifacts & checksums ==="
for required in vbmeta.img avb_pkmd.bin; do
  if [[ ! -f "${OUT_DIR}/${required}" ]]; then
    echo "ERROR: Missing signed artifact ${OUT_DIR}/${required}. Refusing to flash." >&2
    exit 1
  fi
done
if [[ -f "${OUT_DIR}/SHA256SUMS" ]]; then
  (cd "$OUT_DIR" && sha256sum -c SHA256SUMS)
fi

echo "=== Checking connected fastboot device ==="
DEVICE_LINE="$(fastboot devices | head -n 1 || true)"
if [[ -z "$DEVICE_LINE" ]]; then
  echo "ERROR: No device detected in fastboot mode. Boot into bootloader and retry." >&2
  exit 1
fi
echo "Detected device: ${DEVICE_LINE}"

ACTUAL_PRODUCT="$(fastboot getvar product 2>&1 | awk '/^product:/ {print $2; exit}' || true)"
if [[ -z "$ACTUAL_PRODUCT" || "$ACTUAL_PRODUCT" != "$TARGET" ]]; then
  echo "ERROR: Connected device product '${ACTUAL_PRODUCT:-unknown}' does NOT match target '${TARGET}'! Aborting to prevent bricking." >&2
  exit 1
fi
echo "Verified hardware product: ${ACTUAL_PRODUCT}"
if [[ "$TARGET" == "FP5" ]]; then
  echo "NOTE: Confirm Fairphone 5 bootloader supports custom AVB key flashing before re-locking."
fi

read -r -p "Flash signed Callidus OS images onto ${TARGET} (${DEVICE_LINE})? This erases user data! [yes/NO]: " CONFIRM
if [[ "$CONFIRM" != "yes" ]]; then
  echo "Aborted by user."
  exit 0
fi

echo "Flashing A/B boot partitions and custom AVB root-of-trust key..."
for part in boot init_boot vendor_boot; do
  if [[ -f "${OUT_DIR}/${part}.img" ]]; then
    fastboot flash --slot=all "$part" "${OUT_DIR}/${part}.img"
  fi
done
fastboot flash --slot=all vbmeta "${OUT_DIR}/vbmeta.img"
fastboot erase avb_custom_key
fastboot flash avb_custom_key "${OUT_DIR}/avb_pkmd.bin"

echo "Transitioning to userspace fastbootd for logical dynamic partitions..."
fastboot reboot fastboot
USERSPACE_FLAG="$(fastboot getvar is-userspace 2>&1 | awk '/^is-userspace:/ {print $2; exit}' || true)"
if [[ "$USERSPACE_FLAG" != "yes" ]]; then
  echo "ERROR: Device did not enter userspace fastbootd (is-userspace='${USERSPACE_FLAG}'). Aborting before flashing logical partitions." >&2
  exit 1
fi

for part in system vendor product system_ext; do
  if [[ -f "${OUT_DIR}/${part}.img" ]]; then
    fastboot flash "$part" "${OUT_DIR}/${part}.img"
  fi
done
fastboot --set-active=a
fastboot -w

echo "Initial flash complete. Reboot to verify the signed OS boots cleanly before locking."
read -r -p "Re-lock bootloader now to enforce hardware Verified Boot (Yellow state)? Only type 'LOCK' if boot verified cleanly: " LOCK_CONFIRM
if [[ "$LOCK_CONFIRM" == "LOCK" ]]; then
  fastboot flashing lock
else
  echo "Leaving bootloader unlocked. Lock manually later with: fastboot flashing lock"
fi
