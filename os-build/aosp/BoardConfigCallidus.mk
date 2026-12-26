# Callidus OS — Board Config Hardening Blueprint (BoardConfigCallidus.mk)
# Include inside device/<oem>/<codename>/BoardConfig.mk on your Linux build host.

TARGET_ARCH := arm64
ifeq ($(TARGET_DEVICE),FP5)
TARGET_ARCH_VARIANT := armv8-2a
else
TARGET_ARCH_VARIANT := armv9-a
endif
TARGET_CPU_ABI := arm64-v8a

# Seamless A/B Updates & Immutable EROFS Read-Only Partitions
AB_OTA_UPDATER := true
BOARD_USES_SYSTEM_OTHER_ODEX := false
TARGET_RO_FILE_SYSTEM_TYPE := erofs
BOARD_EROFS_COMPRESSOR := lz4hc
BOARD_EROFS_PCLUSTER_SIZE := 262144
BOARD_SYSTEMIMAGE_FILE_SYSTEM_TYPE := erofs
BOARD_VENDORIMAGE_FILE_SYSTEM_TYPE := erofs
BOARD_PRODUCTIMAGE_FILE_SYSTEM_TYPE := erofs
BOARD_SYSTEM_EXTIMAGE_FILE_SYSTEM_TYPE := erofs

# Android Verified Boot (AVB 2.0) + Custom Hardware Key Support
BOARD_AVB_ENABLE := true
BOARD_AVB_ALGORITHM := SHA256_RSA4096
BOARD_AVB_MAKE_VBMETA_IMAGE_ARGS += --flags 0
BOARD_AVB_ROLLBACK_INDEX := $(shell date +%Y%m%d)
BOARD_AVB_VBMETA_SYSTEM := system system_ext product
BOARD_AVB_VBMETA_SYSTEM_ALGORITHM := SHA256_RSA4096

# Kernel Command Line Memory & SELinux Hardening
BOARD_KERNEL_CMDLINE += androidboot.selinux=enforcing
BOARD_KERNEL_CMDLINE += init_on_alloc=1 init_on_free=1 slab_nomerge page_alloc.shuffle=1
BOARD_KERNEL_CMDLINE += pti=on randomize_kstack_offset=on vsyscall=none

# Strict SELinux Policy Overlay (system_ext private so /system/bin file_contexts & system_file_type pass Treble)
SYSTEM_EXT_PRIVATE_SEPOLICY_DIRS += device/callidus/common/sepolicy
