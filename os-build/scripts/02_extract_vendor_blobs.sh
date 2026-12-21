#!/usr/bin/env bash
# Callidus OS — Step 2: Extract Proprietary Vendor Drivers & Firmware Locally
# Vendor blobs are copyrighted by the SoC/OEM and MUST be extracted on your own machine.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OS_BUILD_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
WORK_DIR="${WORK_DIR:-$HOME/callidus-aosp}"
TARGET="${1:-shiba}"
FACTORY_ZIP="${2:-}"

if [[ -z "$FACTORY_ZIP" || ! -f "$FACTORY_ZIP" ]]; then
  echo "Usage: $0 <shiba|husky|tokay|FP5> <path-to-official-oem-factory-image.zip>" >&2
  echo "Download the official signed factory image for your exact device and verify its SHA-256 first." >&2
  exit 1
fi

EXPECTED_SHA="${EXPECTED_SHA256:-}"
ACTUAL_SHA="$(sha256sum "$FACTORY_ZIP" | awk '{print $1}')"
echo "Factory image SHA-256: ${ACTUAL_SHA}"
if [[ -n "$EXPECTED_SHA" && "$ACTUAL_SHA" != "$EXPECTED_SHA" ]]; then
  echo "ERROR: Factory image SHA-256 mismatch!" >&2
  echo "  Expected: ${EXPECTED_SHA}" >&2
  echo "  Actual  : ${ACTUAL_SHA}" >&2
  exit 1
fi

EXTRACT_DIR="${WORK_DIR}/vendor_extract/${TARGET}"
mkdir -p "$EXTRACT_DIR"

echo "Expected proprietary HAL checklist for ${TARGET}:"
jq -r --arg t "$TARGET" '.targets[] | select(.codename == $t) | .halChecklist[] | "  - " + .' "${OS_BUILD_DIR}/device/callidus_devices.json"

case "$TARGET" in
  shiba|husky|tokay)
    echo "Running adevtool extraction flow for Pixel target '${TARGET}'..."
    if [[ ! -d "${WORK_DIR}/vendor/adevtool" ]]; then
      echo "ERROR: vendor/adevtool not found in ${WORK_DIR}. Run 01_sync_aosp.sh first." >&2
      exit 1
    fi
    (
      cd "$WORK_DIR"
      ./vendor/adevtool/bin/run generate-all -d "$TARGET" -f "$FACTORY_ZIP" -c
    )
    ;;
  FP5)
    echo "Extracting Fairphone 5 factory image into ${EXTRACT_DIR}..."
    unzip -q -o "$FACTORY_ZIP" -d "$EXTRACT_DIR"
    if [[ -x "${WORK_DIR}/device/fairphone/FP5/extract-files.sh" ]]; then
      (
        cd "${WORK_DIR}/device/fairphone/FP5"
        ./extract-files.sh "$EXTRACT_DIR"
      )
    else
      echo "NOTE: device/fairphone/FP5/extract-files.sh not found in tree; copy extracted images to vendor/fairphone/FP5 manually."
    fi
    ;;
  *)
    echo "ERROR: Unsupported target '$TARGET'." >&2
    exit 1
    ;;
esac

echo "PASS: Proprietary vendor blobs extracted locally for '${TARGET}' (never commit vendor/ to Git)."
