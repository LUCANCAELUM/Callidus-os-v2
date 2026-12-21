# Callidus OS — Dedicated Linux AOSP Build Orchestrator
SHELL := /usr/bin/env bash
TARGET ?= shiba
AOSP_TAG ?= android-15.0.0_r5
WORK_DIR ?= $(HOME)/callidus-aosp
FACTORY_ZIP ?=

.PHONY: help preflight sync vendor build sign flash verify-scripts

help:
	@echo "Callidus OS AOSP Build Targets (Linux host, 32-64 GB RAM, 350+ GB disk):"
	@echo "  make preflight                               Check workstation RAM, disk & tools"
	@echo "  make sync TARGET=shiba                       Sync AOSP & copy Callidus overlays"
	@echo "  make vendor TARGET=shiba FACTORY_ZIP=...     Extract proprietary OEM blobs locally"
	@echo "  make build TARGET=shiba                      Merge hardened kernel & build AOSP images"
	@echo "  make sign TARGET=shiba                       Sign images with offline RSA-4096 AVB key"
	@echo "  make flash TARGET=shiba                      Flash signed images via fastboot (unlocked phone)"
	@echo "  make verify-scripts                          Syntax-check all shell scripts & JSON configs"

preflight:
	WORK_DIR="$(WORK_DIR)" ./scripts/00_preflight_host.sh

sync:
	WORK_DIR="$(WORK_DIR)" AOSP_TAG="$(AOSP_TAG)" ./scripts/01_sync_aosp.sh "$(TARGET)"

vendor:
	WORK_DIR="$(WORK_DIR)" ./scripts/02_extract_vendor_blobs.sh "$(TARGET)" "$(FACTORY_ZIP)"

build:
	WORK_DIR="$(WORK_DIR)" ./scripts/03_build_kernel_and_rom.sh "$(TARGET)"

sign:
	WORK_DIR="$(WORK_DIR)" ./scripts/04_sign_and_flash.sh "$(TARGET)" sign

flash:
	WORK_DIR="$(WORK_DIR)" ./scripts/04_sign_and_flash.sh "$(TARGET)" flash

verify-scripts:
	@for s in bootloader/avb_sign.sh scripts/*.sh; do bash -n "$$s" && echo "OK: $$s"; done
	@node -e 'JSON.parse(require("fs").readFileSync("device/callidus_devices.json","utf8")); console.log("OK: device/callidus_devices.json")'
