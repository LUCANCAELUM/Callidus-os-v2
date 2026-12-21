#!/usr/bin/env bash
# Callidus OS — Step 1: Sync AOSP Source Tree & Local Manifest
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OS_BUILD_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
WORK_DIR="${WORK_DIR:-$HOME/callidus-aosp}"
AOSP_TAG="${AOSP_TAG:-android-15.0.0_r5}"
TARGET="${1:-shiba}"
JOBS="${JOBS:-$(nproc)}"

case "$TARGET" in
  shiba|husky|tokay|FP5) ;;
  *)
    echo "ERROR: Unsupported target '$TARGET'. Supported: shiba, husky, tokay, FP5" >&2
    exit 1
    ;;
esac

mkdir -p "$WORK_DIR/.repo/local_manifests"
cp "${OS_BUILD_DIR}/aosp/local_manifest.xml" "${WORK_DIR}/.repo/local_manifests/callidus.xml"
echo "Installed local manifest -> ${WORK_DIR}/.repo/local_manifests/callidus.xml"

echo "Initializing AOSP (${AOSP_TAG}) in ${WORK_DIR}..."
(
  cd "$WORK_DIR"
  repo init -u https://android.googlesource.com/platform/manifest -b "${AOSP_TAG}" --depth=1
  repo sync -c --no-tags --no-clone-bundle -j"${JOBS}"
)

echo "Copying Callidus OS AOSP overlays into device/callidus/common/..."
mkdir -p "${WORK_DIR}/device/callidus/common/sepolicy"
cp "${OS_BUILD_DIR}/aosp/callidus_product.mk" "${WORK_DIR}/device/callidus/common/"
cp "${OS_BUILD_DIR}/aosp/BoardConfigCallidus.mk" "${WORK_DIR}/device/callidus/common/"
cp "${OS_BUILD_DIR}/aosp/callidus_sepolicy.te" "${WORK_DIR}/device/callidus/common/sepolicy/"
cp "${OS_BUILD_DIR}/kernel/callidus_hardened_arm64.config" "${WORK_DIR}/device/callidus/common/"

echo "PASS: AOSP source sync and Callidus overlays prepared for target '${TARGET}'."
