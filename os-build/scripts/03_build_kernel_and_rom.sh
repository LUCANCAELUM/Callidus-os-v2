#!/usr/bin/env bash
# Callidus OS — Step 3: Build Hardened ARM64 Linux Kernel & AOSP Target Files
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OS_BUILD_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
WORK_DIR="${WORK_DIR:-$HOME/callidus-aosp}"
TARGET="${1:-shiba}"
JOBS="${JOBS:-$(nproc)}"
OUT_RELEASE="${WORK_DIR}/out/callidus-release-${TARGET}"

case "$TARGET" in
  shiba|husky|tokay)
    KERNEL_DIR="${WORK_DIR}/kernel/google/shusky"
    ;;
  FP5)
    KERNEL_DIR="${WORK_DIR}/kernel/fairphone/qcm6490"
    ;;
  *)
    echo "ERROR: Unsupported target '$TARGET'." >&2
    exit 1
    ;;
esac

mkdir -p "$OUT_RELEASE"

echo "[1/3] Applying Callidus hardened ARM64 kernel config fragment..."
FRAG="${OS_BUILD_DIR}/kernel/callidus_hardened_arm64.config"
if [[ -f "${KERNEL_DIR}/scripts/kconfig/merge_config.sh" ]]; then
  echo "  Kernel tree detected at ${KERNEL_DIR}"
  (
    cd "$KERNEL_DIR"
    export ARCH=arm64
    export SUBARCH=arm64
    export LLVM=1
    export LLVM_IAS=1
    ./scripts/kconfig/merge_config.sh -m arch/arm64/configs/gki_defconfig "$FRAG"
  )
else
  echo "  NOTE: ${KERNEL_DIR} not yet synced; config fragment ready at ${FRAG}"
  echo "  After syncing kernel source, re-run this script on your Linux build host."
  exit 1
fi

echo "[2/3] Building AOSP target-files-package for callidus_${TARGET}-user..."
(
  cd "$WORK_DIR"
  set +u
  # shellcheck disable=SC1091
  source build/envsetup.sh
  lunch "callidus_${TARGET}-user"
  set -u
  m -j"${JOBS}" target-files-package otatools-package
)

echo "[3/3] Staging unsigned boot/system/vendor images into ${OUT_RELEASE}..."
PRODUCT_OUT="${WORK_DIR}/out/target/product/${TARGET}"
for img in boot.img init_boot.img vendor_boot.img system.img vendor.img product.img system_ext.img; do
  if [[ -f "${PRODUCT_OUT}/${img}" ]]; then
    cp "${PRODUCT_OUT}/${img}" "${OUT_RELEASE}/${img}"
  fi
done

echo "PASS: Build outputs staged at ${OUT_RELEASE}. Next step: run 04_sign_and_flash.sh ${TARGET}"
