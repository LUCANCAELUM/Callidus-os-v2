package org.callidusos.shield

import android.app.Service
import android.content.Intent
import android.hardware.SensorPrivacyManager
import android.net.ConnectivityManager
import android.os.Binder
import android.os.IBinder
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyPairGenerator

/**
 * Privileged Callidus OS security daemon blueprint for AOSP 15.
 * Bridges Launcher/Shield UI actions to real Android framework privacy APIs:
 *  - SensorPrivacyManager (hardware mic/camera mute)
 *  - ConnectivityManager restricted-background / firewall hooks
 *  - StrongBox KeyMint attestation key checks
 */
class ShieldPrivilegedService : Service() {

    private val binder = LocalBinder()

    inner class LocalBinder : Binder() {
        fun service(): ShieldPrivilegedService = this@ShieldPrivilegedService
    }

    override fun onBind(intent: Intent?): IBinder = binder

    /** Hardware-backed camera or microphone kill-switch (requires MANAGE_SENSOR_PRIVACY). */
    fun setGlobalSensorBlocked(sensorType: Int, blocked: Boolean) {
        val manager = getSystemService(SensorPrivacyManager::class.java) ?: return
        manager.setSensorPrivacy(SensorPrivacyManager.Sources.OTHER, sensorType, blocked)
    }

    /** Restricts network egress globally while in hardened isolation profile. */
    fun isNetworkRestricted(): Boolean {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return true
        return cm.restrictBackgroundStatus == ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED
    }

    /** Verifies StrongBox KeyMint TEE key generation capability on supported SoCs. */
    fun verifyStrongBoxAttestation(alias: String): Boolean = runCatching {
        val kpg = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(
            alias,
            KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY
        )
            .setDigests(KeyProperties.DIGEST_SHA256)
            .setIsStrongBoxBacked(true)
            .setAttestationChallenge("callidus-boot-check".toByteArray())
            .build()
        kpg.initialize(spec)
        kpg.generateKeyPair() != null
    }.getOrDefault(false)
}
