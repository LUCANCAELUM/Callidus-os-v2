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

AVBTOOL_CMD=()
if [[ -n "${AVBTOOL:-}" ]]; then
  read -r -a AVBTOOL_CMD <<< "$AVBTOOL"
elif command -v avbtool >/dev/null 2>&1; then
  AVBTOOL_CMD=("avbtool")
elif [[ -f "${WORK_DIR:-$HOME/callidus-aosp}/external/avb/avbtool.py" ]]; then
  AVBTOOL_CMD=("python3" "${WORK_DIR:-$HOME/callidus-aosp}/external/avb/avbtool.py")
else
  echo "ERROR: avbtool not found in PATH or external/avb/avbtool.py." >&2
  exit 1
fi

echo "[2/5] Extracting AVB public key metadata (avb_pkmd.bin) for bootloader custom key..."
"${AVBTOOL_CMD[@]}" extract_public_key --key "${KEY_DIR}/avb.pem" --output "${OUT_DIR}/avb_pkmd.bin"
sha256sum "${OUT_DIR}/avb_pkmd.bin" > "${OUT_DIR}/avb_pkmd.sha256"

echo "[3/5] Signing boot/system/system_ext/product/vendor vbmeta chain..."
ROLLBACK_INDEX="$(date +%Y%m%d)"
DESC_ARGS=()
SIGNED_IMGS=()
for img in boot.img init_boot.img vendor_boot.img system.img system_ext.img product.img vendor.img; do
  if [[ -f "${OUT_DIR}/${img}" ]]; then
    DESC_ARGS+=(--include_descriptors_from_image "${OUT_DIR}/${img}")
    SIGNED_IMGS+=("$img")
  fi
done
if (( ${#DESC_ARGS[@]} == 0 )); then
  echo "ERROR: No partition images found in ${OUT_DIR} to sign." >&2
  exit 1
fi
echo "  Including AVB descriptors from: ${SIGNED_IMGS[*]}"

"${AVBTOOL_CMD[@]}" make_vbmeta_image \
  --algorithm SHA256_RSA4096 \
  --key "${KEY_DIR}/avb.pem" \
  --rollback_index "${ROLLBACK_INDEX}" \
  "${DESC_ARGS[@]}" \
  --output "${OUT_DIR}/vbmeta.img"

echo "[4/5] Verifying signed vbmeta chain locally..."
"${AVBTOOL_CMD[@]}" verify_image --image "${OUT_DIR}/vbmeta.img" --key "${KEY_DIR}/avb.pem"
(
  cd "$OUT_DIR"
  sha256sum ./*.img avb_pkmd.bin > SHA256SUMS
)

echo "[5/5] Hardware bootloader flash commands (run manually in fastboot mode):"
cat <<EOF
  fastboot flash --slot=all vbmeta "${OUT_DIR}/vbmeta.img"
  fastboot flash avb_custom_key "${OUT_DIR}/avb_pkmd.bin"
  fastboot flashing lock
EOF
