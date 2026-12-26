# Callidus OS — Dedicated Linux AOSP Build Orchestrator
SHELL := /usr/bin/env bash
TARGET ?= shiba
AOSP_TAG ?= android-15.0.0_r5
WORK_DIR ?= $(HOME)/callidus-aosp
FACTORY_ZIP ?=
KEEPASSDX_ZIP ?= ../KeePassDX-4.6.3.zip

.PHONY: help preflight sync vendor keepassdx build sign flash bundle test-daemons test-sensors lint-sepolicy verify-scripts

help:
	@echo "Callidus OS AOSP Build Targets (Linux host, 32-64 GB RAM, 350+ GB disk):"
	@echo "  make preflight                               Check workstation RAM, disk & tools"
	@echo "  make sync TARGET=shiba                       Sync AOSP & copy Callidus overlays"
	@echo "  make vendor TARGET=shiba FACTORY_ZIP=...     Extract proprietary OEM blobs locally"
	@echo "  make keepassdx KEEPASSDX_ZIP=...             Build optional KeePassDX APK from source zip"
	@echo "  make test-sensors                            Run automated mag/gyro/light accuracy suite"
	@echo "  make lint-sepolicy                           Lint & audit SELinux policy and file_contexts"
	@echo "  make build TARGET=shiba                      Merge hardened kernel & build AOSP images"
	@echo "  make sign TARGET=shiba                       Sign images with offline RSA-4096 AVB key"
	@echo "  make flash TARGET=shiba                      Flash signed images via fastboot (unlocked phone)"
	@echo "  make test-daemons                            Compile & self-test C starter daemons locally"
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

test-sensors:
	python3 scripts/02c_verify_sensors.py --self-test

lint-sepolicy:
	python3 scripts/02d_lint_sepolicy.py --self-test

build:
	WORK_DIR="$(WORK_DIR)" ./scripts/03_build_kernel_and_rom.sh "$(TARGET)"

sign:
	WORK_DIR="$(WORK_DIR)" ./scripts/04_sign_and_flash.sh "$(TARGET)" sign

flash:
	WORK_DIR="$(WORK_DIR)" ./scripts/04_sign_and_flash.sh "$(TARGET)" flash

test-daemons:
	@TMP=$$(mktemp -d); trap 'rm -rf "$$TMP"' EXIT; \
	cc -std=c11 -Wall -Wextra -Werror -O2 -o "$$TMP/callidus_mixnet_daemon" daemons/callidus_mixnet_daemon/mixnet_daemon.c; \
	cc -std=c11 -Wall -Wextra -Werror -O2 -o "$$TMP/callidus_sanitizer_service" daemons/callidus_sanitizer_service/sanitizer_service.c; \
	cc -std=c11 -Wall -Wextra -Werror -O2 -o "$$TMP/callidus_vault_daemon" daemons/callidus_vault_daemon/vault_daemon.c; \
	"$$TMP/callidus_mixnet_daemon" --self-test; \
	"$$TMP/callidus_sanitizer_service" --self-test; \
	"$$TMP/callidus_vault_daemon" --self-test; \
	python3 scripts/test_daemon_ipc.py "$$TMP"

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
		daemons/callidus_mixnet_daemon/Android.bp \
		daemons/callidus_mixnet_daemon/mixnet_daemon.c \
		daemons/callidus_sanitizer_service/Android.bp \
		daemons/callidus_sanitizer_service/sanitizer_service.c \
		daemons/callidus_vault_daemon/Android.bp \
		daemons/callidus_vault_daemon/vault_daemon.c \
		scripts/02c_verify_sensors.py \
		scripts/02d_lint_sepolicy.py \
		scripts/test_daemon_ipc.py \
		APK_WRAPPER_GUIDE.md \
		INSTALL.md; \
	do \
		test -s "$$f" || { echo "MISSING: $$f" >&2; exit 1; }; \
		echo "OK: $$f"; \
	done
