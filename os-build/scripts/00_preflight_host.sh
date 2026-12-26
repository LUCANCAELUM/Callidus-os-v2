#!/usr/bin/env bash
# Callidus OS — Step 0: Linux AOSP Build Host Preflight Check
# Verifies RAM, NVMe disk, OS, and required build tools before syncing AOSP.
set -euo pipefail

MIN_RAM_GB=32
MIN_DISK_GB=350
WORK_DIR="${WORK_DIR:-$HOME/callidus-aosp}"

echo "=== Callidus OS Build Workstation Preflight ==="
echo "Target workspace: ${WORK_DIR}"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "ERROR: AOSP builds require a 64-bit Linux host (Ubuntu 24.04 LTS recommended)." >&2
  exit 1
fi

CPU_CORES="$(nproc)"
RAM_KB="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
RAM_GB="$(( RAM_KB / 1024 / 1024 ))"
CHECK_PATH="$WORK_DIR"
mkdir -p "$CHECK_PATH"
AVAIL_KB="$(df -Pk "$CHECK_PATH" | awk 'NR==2 {print $4}')"
AVAIL_GB="$(( AVAIL_KB / 1024 / 1024 ))"

echo "CPU cores : ${CPU_CORES}"
echo "RAM       : ${RAM_GB} GB (minimum ${MIN_RAM_GB} GB; 64 GB recommended)"
echo "Free disk : ${AVAIL_GB} GB (minimum ${MIN_DISK_GB} GB on ${CHECK_PATH})"

FAIL=0
if (( RAM_GB < MIN_RAM_GB )); then
  echo "WARN: RAM is below ${MIN_RAM_GB} GB — builds may fail with OOM unless swap is added."
  FAIL=1
fi
if (( AVAIL_GB < MIN_DISK_GB )); then
  echo "ERROR: Free disk space is below ${MIN_DISK_GB} GB." >&2
  FAIL=1
fi

REQUIRED_TOOLS=(git python3 openssl unzip jq curl adb fastboot make gcc g++ clang node sha256sum tar)
MISSING=()
for tool in "${REQUIRED_TOOLS[@]}"; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    MISSING+=("$tool")
  fi
done

if ! command -v repo >/dev/null 2>&1; then
  echo "MISSING: repo tool (Google AOSP repo launcher)"
  echo "  Install with: mkdir -p ~/.local/bin && curl -s https://storage.googleapis.com/git-repo-downloads/repo -o ~/.local/bin/repo && chmod +x ~/.local/bin/repo"
  FAIL=1
fi

if (( ${#MISSING[@]} > 0 )); then
  echo "MISSING host packages/tools: ${MISSING[*]}"
  echo "Suggested Ubuntu 24.04 LTS install command:"
  echo "  sudo apt update && sudo apt install -y git-core gnupg flex bison build-essential zip curl zlib1g-dev libc6-dev-i386 x11proto-core-dev libx11-dev lib32z1-dev libgl1-mesa-dev libxml2-utils xsltproc unzip fontconfig python3 jq openssl clang lld adb fastboot nodejs npm"
  FAIL=1
fi

if ! command -v avbtool >/dev/null 2>&1; then
  echo "NOTE: avbtool not yet in PATH (provided automatically after AOSP repo sync inside external/avb/avbtool.py)."
fi

if (( FAIL == 0 )); then
  echo "PASS: Workstation meets Callidus OS AOSP build prerequisites."
else
  echo "Preflight completed with warnings/missing items above."
  exit 1
fi
