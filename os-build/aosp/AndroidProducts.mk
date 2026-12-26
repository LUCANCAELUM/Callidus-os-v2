# Callidus OS — AOSP Lunch Target Registration (AndroidProducts.mk)
# Installed into device/callidus/common/AndroidProducts.mk by 01_sync_aosp.sh.

PRODUCT_MAKEFILES := \
    $(LOCAL_DIR)/callidus_shiba.mk \
    $(LOCAL_DIR)/callidus_husky.mk \
    $(LOCAL_DIR)/callidus_tokay.mk \
    $(LOCAL_DIR)/callidus_FP5.mk

COMMON_LUNCH_CHOICES := \
    callidus_shiba-user \
    callidus_shiba-userdebug \
    callidus_husky-user \
    callidus_husky-userdebug \
    callidus_tokay-user \
    callidus_tokay-userdebug \
    callidus_FP5-user \
    callidus_FP5-userdebug
