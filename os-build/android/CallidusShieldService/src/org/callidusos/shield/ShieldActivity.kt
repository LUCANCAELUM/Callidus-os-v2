package org.callidusos.shield

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.SensorPrivacyManager
import android.os.Bundle
import android.os.IBinder
import android.util.TypedValue
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView

/**
 * Local system control panel launched by CallidusLauncher via org.callidusos.action.OPEN_SHIELD.
 * Uses pure Android framework widgets for reliable AOSP 15 Soong compilation with zero network access.
 */
class ShieldActivity : Activity() {

    private var shieldService: ShieldPrivilegedService? = null
    private var bound = false
    private lateinit var attestationStatusView: TextView
    private lateinit var networkStatusView: TextView

    private val connection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, binder: IBinder?) {
            shieldService = (binder as? ShieldPrivilegedService.LocalBinder)?.service()
            bound = shieldService != null
            refreshStatus()
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            shieldService = null
            bound = false
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(buildContentView())
    }

    override fun onStart() {
        super.onStart()
        val intent = Intent(this, ShieldPrivilegedService::class.java)
        bindService(intent, connection, Context.BIND_AUTO_CREATE)
    }

    override fun onStop() {
        super.onStop()
        if (bound) {
            unbindService(connection)
            bound = false
        }
    }

    private fun dp(value: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        value.toFloat(),
        resources.displayMetrics
    ).toInt()

    private fun cardBg(hex: String = "#111A2E"): GradientDrawable = GradientDrawable().apply {
        setColor(Color.parseColor(hex))
        cornerRadius = dp(18).toFloat()
        setStroke(dp(1), Color.parseColor("#24324D"))
    }

    private fun refreshStatus() {
        val svc = shieldService ?: return
        val netRestricted = svc.isNetworkRestricted()
        networkStatusView.text = if (netRestricted) {
            "Background Data Saver: Restricted"
        } else {
            "Background Data Saver: Standard"
        }
        attestationStatusView.text = "StrongBox KeyMint: Verifying..."
        Thread {
            val strongBoxOk = svc.verifyStrongBoxAttestation("callidus_shield_check")
            runOnUiThread {
                attestationStatusView.text = if (strongBoxOk) {
                    "StrongBox KeyMint: Verified"
                } else {
                    "StrongBox KeyMint: Unavailable on this hardware"
                }
            }
        }.start()
    }

    private fun buildContentView(): ScrollView {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#050811"))
            setPadding(dp(20), dp(36), dp(20), dp(28))
        }

        val eyebrow = TextView(this).apply {
            text = "CALLIDUS OS"
            setTextColor(Color.parseColor("#38BDF8"))
            textSize = 11f
            typeface = Typeface.DEFAULT_BOLD
        }
        val title = TextView(this).apply {
            text = "Shield Controls"
            setTextColor(Color.WHITE)
            textSize = 24f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(4), 0, dp(16))
        }
        root.addView(eyebrow)
        root.addView(title)

        // Sensor kill-switches card
        val sensorCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg()
            setPadding(dp(18), dp(16), dp(18), dp(16))
        }
        sensorCard.addView(makeSwitchRow("Block Microphone Hardware", SensorPrivacyManager.Sensors.MICROPHONE))
        sensorCard.addView(makeSwitchRow("Block Camera Hardware", SensorPrivacyManager.Sensors.CAMERA))
        root.addView(sensorCard)

        // System verification status card
        val statusCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg()
            setPadding(dp(18), dp(16), dp(18), dp(16))
        }.also {
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            lp.topMargin = dp(14)
            it.layoutParams = lp
        }
        networkStatusView = TextView(this).apply {
            text = "Background Data Saver: Checking..."
            setTextColor(Color.parseColor("#E2E8F0"))
            textSize = 14f
        }
        attestationStatusView = TextView(this).apply {
            text = "StrongBox KeyMint: Checking..."
            setTextColor(Color.parseColor("#94A3B8"))
            textSize = 13f
            setPadding(0, dp(8), 0, 0)
        }
        statusCard.addView(networkStatusView)
        statusCard.addView(attestationStatusView)
        root.addView(statusCard)

        return ScrollView(this).apply { addView(root) }
    }

    private fun makeSwitchRow(label: String, sensorType: Int): LinearLayout {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(8), 0, dp(8))
        }
        val tv = TextView(this).apply {
            text = label
            setTextColor(Color.WHITE)
            textSize = 15f
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val toggle = Switch(this).apply {
            setOnCheckedChangeListener { _, isChecked ->
                shieldService?.setGlobalSensorBlocked(sensorType, isChecked)
            }
        }
        row.addView(tv)
        row.addView(toggle)
        return row
    }
}
