#!/usr/bin/env bash
# Callidus OS — Step 3: Validate Tree, Build Hardened ARM64 Kernel & AOSP Target Files
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OS_BUILD_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
WORK_DIR="${WORK_DIR:-$HOME/callidus-aosp}"
TARGET="${1:-shiba}"
JOBS="${JOBS:-$(nproc)}"
OUT_RELEASE="${WORK_DIR}/out/callidus-release-${TARGET}"

case "$TARGET" in
  shiba|husky)
    KERNEL_DIR="${WORK_DIR}/kernel/google/shusky"
    VENDOR_DIR="${WORK_DIR}/vendor/google_devices/${TARGET}"
    BOARD_MK_CHECK=("${WORK_DIR}/device/google/shusky/${TARGET}/BoardConfig.mk" "${WORK_DIR}/device/google/shusky/BoardConfig-common.mk")
    ;;
  tokay)
    KERNEL_DIR="${WORK_DIR}/kernel/google/caimito"
    VENDOR_DIR="${WORK_DIR}/vendor/google_devices/tokay"
    BOARD_MK_CHECK=("${WORK_DIR}/device/google/caimito/tokay/BoardConfig.mk" "${WORK_DIR}/device/google/caimito/BoardConfig-common.mk")
    ;;
  FP5)
    KERNEL_DIR="${WORK_DIR}/kernel/fairphone/qcm6490"
    VENDOR_DIR="${WORK_DIR}/vendor/fairphone/FP5"
    BOARD_MK_CHECK=("${WORK_DIR}/device/fairphone/FP5/BoardConfig.mk")
    ;;
  *)
    echo "ERROR: Unsupported target '$TARGET'." >&2
    exit 1
    ;;
esac

echo "[0/3] Validating staged Callidus OS tree before long AOSP build..."
REQUIRED_PATHS=(
  "${WORK_DIR}/device/callidus/common/AndroidProducts.mk"
  "${WORK_DIR}/device/callidus/common/callidus_product.mk"
  "${WORK_DIR}/device/callidus/common/BoardConfigCallidus.mk"
  "${WORK_DIR}/device/callidus/common/callidus_${TARGET}.mk"
  "${WORK_DIR}/device/callidus/common/init.callidus.rc"
  "${WORK_DIR}/device/callidus/common/sepolicy/callidus_sepolicy.te"
  "${WORK_DIR}/device/callidus/common/sepolicy/file_contexts"
  "${WORK_DIR}/packages/apps/CallidusLauncher/Android.bp"
  "${WORK_DIR}/packages/apps/CallidusLauncher/AndroidManifest.xml"
  "${WORK_DIR}/packages/apps/CallidusShieldService/Android.bp"
  "${WORK_DIR}/packages/apps/CallidusShieldService/AndroidManifest.xml"
  "${WORK_DIR}/packages/apps/CallidusPermissions/Android.bp"
  "${WORK_DIR}/packages/apps/CallidusPermissions/privapp-permissions-callidus.xml"
  "${WORK_DIR}/external/callidus-daemons/callidus_mixnet_daemon/Android.bp"
  "${WORK_DIR}/external/callidus-daemons/callidus_mixnet_daemon/mixnet_daemon.c"
  "${WORK_DIR}/external/callidus-daemons/callidus_sanitizer_service/Android.bp"
  "${WORK_DIR}/external/callidus-daemons/callidus_sanitizer_service/sanitizer_service.c"
  "${WORK_DIR}/external/callidus-daemons/callidus_vault_daemon/Android.bp"
  "${WORK_DIR}/external/callidus-daemons/callidus_vault_daemon/vault_daemon.c"
)
for req in "${REQUIRED_PATHS[@]}"; do
  if [[ ! -s "$req" ]]; then
    echo "ERROR: Missing required staged file: ${req}" >&2
    echo "  Run scripts/01_sync_aosp.sh ${TARGET} first." >&2
    exit 1
  fi
done

if [[ ! -d "$VENDOR_DIR" ]]; then
  echo "ERROR: Vendor blobs directory not found: ${VENDOR_DIR}" >&2
  echo "  Run scripts/02_extract_vendor_blobs.sh ${TARGET} <factory-image.zip> first." >&2
  exit 1
fi

BOARD_WIRED=0
for bmk in "${BOARD_MK_CHECK[@]}"; do
  if [[ -f "$bmk" ]] && grep -Fq "device/callidus/common/BoardConfigCallidus.mk" "$bmk"; then
    BOARD_WIRED=1
    break
  fi
done
if (( BOARD_WIRED == 0 )); then
  echo "WARN: Could not confirm BoardConfigCallidus.mk is included in ${BOARD_MK_CHECK[*]}."
  echo "  Continuing only if your device tree includes it indirectly."
fi

mkdir -p "$OUT_RELEASE"

if [[ "${SKIP_SENSOR_TEST:-0}" != "1" ]]; then
  echo "[0b/3] Running automated hardware sensor accuracy suite (pre-ROM gate)..."
  python3 "${OS_BUILD_DIR}/scripts/02c_verify_sensors.py" --self-test --report "${OUT_RELEASE}/sensor_suite_report.json"
else
  echo "[0b/3] Skipping sensor accuracy suite (SKIP_SENSOR_TEST=1)."
fi

if [[ "${SKIP_SEPOLICY_LINT:-0}" != "1" ]]; then
  echo "[0c/3] Running SELinux policy lint & audit verifier (pre-ROM gate)..."
  python3 "${OS_BUILD_DIR}/scripts/02d_lint_sepolicy.py" --self-test --report "${OUT_RELEASE}/sepolicy_lint_report.json"
else
  echo "[0c/3] Skipping SELinux policy lint (SKIP_SEPOLICY_LINT=1)."
fi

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
  echo "  ERROR: ${KERNEL_DIR} not yet synced; config fragment ready at ${FRAG}" >&2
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

echo "Generating SHA256SUMS integrity manifest..."
(
  cd "$OUT_RELEASE"
  sha256sum ./*.img > SHA256SUMS
)

echo "PASS: Build outputs staged & checksummed at ${OUT_RELEASE}. Next step: run 04_sign_and_flash.sh ${TARGET}"
