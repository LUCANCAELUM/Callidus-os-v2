#!/usr/bin/env bash
# Callidus OS — Hardware Bootloader & Android Verified Boot (AVB) Signing Script
# Run ONLY on an offline/hardened Linux build workstation with real AOSP target-files.
set -euo pipefail

TARGET_DEVICE="${1:-shiba}"
OUT_DIR="${2:-out/callidus-signed-${TARGET_DEVICE}}"
KEY_DIR="${KEY_DIR:-./keys/${TARGET_DEVICE}}"

mkdir -p "$KEY_DIR" "$OUT_DIR"

echo "[1/5] Generating offline RSA-4096 AVB root-of-trust keypair..."
if [[ ! -f "${KEY_DIR}/avb.pem" ]]; then
  openssl genrsa -out "${KEY_DIR}/avb.pem" 4096
  chmod 600 "${KEY_DIR}/avb.pem"
fi

echo "[2/5] Extracting AVB public key metadata (avb_pkmd.bin) for bootloader fuse/custom key..."
avbtool extract_public_key --key "${KEY_DIR}/avb.pem" --output "${OUT_DIR}/avb_pkmd.bin"
sha256sum "${OUT_DIR}/avb_pkmd.bin" > "${OUT_DIR}/avb_pkmd.sha256"

echo "[3/5] Signing boot/system/vendor vbmeta chain with monotonic rollback index..."
ROLLBACK_INDEX="$(date +%Y%m%d)"
avbtool make_vbmeta_image \
  --algorithm SHA256_RSA4096 \
  --key "${KEY_DIR}/avb.pem" \
  --rollback_index "${ROLLBACK_INDEX}" \
  --include_descriptors_from_image "${OUT_DIR}/boot.img" \
  --include_descriptors_from_image "${OUT_DIR}/init_boot.img" \
  --include_descriptors_from_image "${OUT_DIR}/vendor_boot.img" \
  --include_descriptors_from_image "${OUT_DIR}/system.img" \
  --include_descriptors_from_image "${OUT_DIR}/vendor.img" \
  --output "${OUT_DIR}/vbmeta.img"

echo "[4/5] Verifying signed vbmeta chain locally..."
avbtool verify_image --image "${OUT_DIR}/vbmeta.img" --key "${KEY_DIR}/avb.pem"

echo "[5/5] Hardware bootloader flash commands (run manually in fastboot mode):"
cat <<EOF
  fastboot flash --slot=all vbmeta "${OUT_DIR}/vbmeta.img"
  fastboot flash avb_custom_key "${OUT_DIR}/avb_pkmd.bin"
  fastboot flashing lock
EOF
