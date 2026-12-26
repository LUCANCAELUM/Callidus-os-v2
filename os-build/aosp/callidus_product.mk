# Callidus OS — AOSP Product Makefile Blueprint (callidus_product.mk)
# Inherited by device/callidus/common/callidus_<codename>.mk on your Linux build host.

PRODUCT_BRAND := Callidus
PRODUCT_MODEL := Callidus Hardened Phone
PRODUCT_MANUFACTURER := Callidus OS

# Immutable Read-Only Verified Partitions (dm-verity + EROFS)
PRODUCT_USE_DYNAMIC_PARTITIONS := true
TARGET_RO_FILE_SYSTEM_TYPE := erofs
BOARD_EROFS_COMPRESSOR := lz4hc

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

# Callidus OS Boot-Time Hardening Init Script
PRODUCT_COPY_FILES += \
    device/callidus/common/init.callidus.rc:$(TARGET_COPY_OUT_SYSTEM)/etc/init/init.callidus.rc

# Implemented Callidus Starter System Modules (os-build/android/ & os-build/daemons/)
PRODUCT_PACKAGES += \
    CallidusLauncher \
    CallidusShieldService \
    privapp-permissions-callidus.xml \
    callidus_mixnet_daemon \
    callidus_sanitizer_service \
    callidus_vault_daemon

# Optional Password Manager (enable after running scripts/02b_build_keepassdx.sh)
# PRODUCT_PACKAGES += KeePassDX

# Roadmap Modules (uncomment once implementations are added)
# PRODUCT_PACKAGES += \
#     CallidusPlaySandbox
