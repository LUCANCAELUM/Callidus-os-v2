# Callidus OS — Dedicated Linux AOSP Build Orchestrator
SHELL := /usr/bin/env bash
TARGET ?= shiba
AOSP_TAG ?= android-15.0.0_r5
WORK_DIR ?= $(HOME)/callidus-aosp
FACTORY_ZIP ?=
KEEPASSDX_ZIP ?= ../KeePassDX-4.6.3.zip

.PHONY: help preflight sync vendor keepassdx build sign flash bundle verify-scripts

help:
	@echo "Callidus OS AOSP Build Targets (Linux host, 32-64 GB RAM, 350+ GB disk):"
	@echo "  make preflight                               Check workstation RAM, disk & tools"
	@echo "  make sync TARGET=shiba                       Sync AOSP & copy Callidus overlays"
	@echo "  make vendor TARGET=shiba FACTORY_ZIP=...     Extract proprietary OEM blobs locally"
	@echo "  make keepassdx KEEPASSDX_ZIP=...             Build optional KeePassDX APK from source zip"
	@echo "  make build TARGET=shiba                      Merge hardened kernel & build AOSP images"
	@echo "  make sign TARGET=shiba                       Sign images with offline RSA-4096 AVB key"
	@echo "  make flash TARGET=shiba                      Flash signed images via fastboot (unlocked phone)"
	@echo "  make bundle                                  Create SHA-256-verified build kit tarball"
	@echo "  make verify-scripts                          Syntax-check all shell scripts, XML & JSON configs"

preflight:
	WORK_DIR="$(WORK_DIR)" ./scripts/00_preflight_host.sh

sync:
	WORK_DIR="$(WORK_DIR)" AOSP_TAG="$(AOSP_TAG)" ./scripts/01_sync_aosp.sh "$(TARGET)"

vendor:
	WORK_DIR="$(WORK_DIR)" ./scripts/02_extract_vendor_blobs.sh "$(TARGET)" "$(FACTORY_ZIP)"

keepassdx:
	WORK_DIR="$(WORK_DIR)" ./scripts/02b_build_keepassdx.sh "$(KEEPASSDX_ZIP)"

build:
	WORK_DIR="$(WORK_DIR)" ./scripts/03_build_kernel_and_rom.sh "$(TARGET)"

sign:
	WORK_DIR="$(WORK_DIR)" ./scripts/04_sign_and_flash.sh "$(TARGET)" sign

flash:
	WORK_DIR="$(WORK_DIR)" ./scripts/04_sign_and_flash.sh "$(TARGET)" flash

bundle: verify-scripts
	tar -czf ../callidus-os-build-kit.tar.gz -C .. os-build
	sha256sum ../callidus-os-build-kit.tar.gz > ../callidus-os-build-kit.tar.gz.sha256
	@cat ../callidus-os-build-kit.tar.gz.sha256

verify-scripts:
	@for s in bootloader/avb_sign.sh scripts/*.sh; do bash -n "$$s" && echo "OK: $$s"; done
	@node -e 'JSON.parse(require("fs").readFileSync("device/callidus_devices.json","utf8")); console.log("OK: device/callidus_devices.json")'
	@for f in \
		aosp/AndroidProducts.mk \
		aosp/BoardConfigCallidus.mk \
		aosp/callidus_product.mk \
		aosp/callidus_target.mk \
		aosp/callidus_sepolicy.te \
		aosp/file_contexts \
		aosp/init.callidus.rc \
		aosp/local_manifest.xml \
		aosp/manifests/local_manifest_shiba_husky.xml \
		aosp/manifests/local_manifest_tokay.xml \
		aosp/manifests/local_manifest_FP5.xml \
		android/Android.bp \
		android/privapp-permissions-callidus.xml \
		android/CallidusLauncher/Android.bp \
		android/CallidusLauncher/AndroidManifest.xml \
		android/CallidusLauncher/src/org/callidusos/launcher/MainActivity.kt \
		android/CallidusShieldService/Android.bp \
		android/CallidusShieldService/AndroidManifest.xml \
		android/CallidusShieldService/src/org/callidusos/shield/ShieldPrivilegedService.kt \
		android/CallidusShieldService/src/org/callidusos/shield/ShieldActivity.kt \
		INSTALL.md; \
	do \
		test -s "$$f" || { echo "MISSING: $$f" >&2; exit 1; }; \
		echo "OK: $$f"; \
	done
