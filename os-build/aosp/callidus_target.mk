# Callidus OS — Per-Device Product Makefile Template
# 01_sync_aosp.sh substitutes __TARGET__ and __DEVICE_MK__.

# Inherit real OEM/AOSP hardware base first (never skip vendor/board inheritance)
$(call inherit-product, __DEVICE_MK__)

# Layer Callidus OS hardened properties, init script, and system apps
$(call inherit-product, device/callidus/common/callidus_product.mk)

PRODUCT_NAME := callidus___TARGET__
PRODUCT_DEVICE := __TARGET__
PRODUCT_BRAND := Callidus
PRODUCT_MODEL := Callidus OS (__TARGET__)
PRODUCT_MANUFACTURER := Callidus OS
