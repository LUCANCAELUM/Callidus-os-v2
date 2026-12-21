# Callidus OS — AOSP Product Makefile Blueprint (callidus_product.mk)
# Include from device/<oem>/<codename>/callidus_<codename>.mk on build host.

PRODUCT_NAME := callidus_arm64
PRODUCT_BRAND := Callidus
PRODUCT_MODEL := Callidus Hardened Phone
PRODUCT_MANUFACTURER := Callidus OS

# Immutable Read-Only Verified Partitions (dm-verity + EROFS)
PRODUCT_USE_DYNAMIC_PARTITIONS := true
BOARD_EROFS_COMPRESSOR := lz4hc
TARGET_RO_FILE_SYSTEM_TYPE := erofs
BOARD_AVB_ENABLE := true
BOARD_AVB_ALGORITHM := SHA256_RSA4096
BOARD_AVB_MAKE_VBMETA_IMAGE_ARGS += --flags 0
BOARD_AVB_ROLLBACK_INDEX := $(shell date +%Y%m%d)

# SELinux Strictly Enforcing (No Permissive Boot Allowed)
BOARD_KERNEL_CMDLINE += androidboot.selinux=enforcing
BOARD_KERNEL_CMDLINE += init_on_alloc=1 init_on_free=1 slab_nomerge

# Hardened Allocator & Zero-Clearnet Privacy Defaults
PRODUCT_PROPERTY_OVERRIDES += \
    ro.build.type=user \
    ro.debuggable=0 \
    ro.adb.secure=1 \
    persist.sys.hardened_malloc=1 \
    persist.callidus.amnesic_default=1 \
    persist.callidus.ohttp_dns=1 \
    persist.callidus.rf_firewall=1 \
    persist.callidus.sandboxed_play_optin=1 \
    persist.callidus.apk_static_audit=1

# Callidus Shell & System Packages
PRODUCT_PACKAGES += \
    CallidusSystemUI \
    CallidusLauncher \
    CallidusShield \
    CallidusMixnetRouter \
    CallidusSanitizer \
    CallidusPlaySandbox
