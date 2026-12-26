package org.callidusos.launcher

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.widget.Button
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

data class LaunchableApp(
    val label: String,
    val packageName: String,
    val launchIntent: Intent
)

/**
 * Privileged zero-telemetry HOME launcher for Callidus OS on AOSP 15.
 * Holds zero INTERNET permission, uses pure Android framework Views for reliable
 * Soong compilation, and dynamically refreshes on package install/removal.
 */
class MainActivity : Activity() {

    private lateinit var appGrid: GridLayout

    private val packageReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            populateAppGrid()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(buildRootView())
        populateAppGrid()

        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_CHANGED)
            addDataScheme("package")
        }
        registerReceiver(packageReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
    }

    override fun onDestroy() {
        runCatching { unregisterReceiver(packageReceiver) }
        super.onDestroy()
    }

    private fun dp(value: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        value.toFloat(),
        resources.displayMetrics
    ).toInt()

    private fun cardDrawable(fillHex: String, strokeHex: String, radiusDp: Int): GradientDrawable =
        GradientDrawable().apply {
            setColor(Color.parseColor(fillHex))
            cornerRadius = dp(radiusDp).toFloat()
            setStroke(dp(1), Color.parseColor(strokeHex))
        }

    private fun buildRootView(): LinearLayout {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#0B1120"), Color.parseColor("#050811"))
            )
            setPadding(dp(16), dp(36), dp(16), dp(20))
        }

        val shieldHeader = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = cardDrawable("#1E293B", "#334155", 20)
            setPadding(dp(16), dp(14), dp(16), dp(14))
            setOnClickListener { openShieldPanel() }
        }

        val textCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        textCol.addView(TextView(this).apply {
            text = "CALLIDUS OS"
            setTextColor(Color.parseColor("#38BDF8"))
            textSize = 11f
            typeface = Typeface.DEFAULT_BOLD
        })
        textCol.addView(TextView(this).apply {
            text = "Shield Enforcing"
            setTextColor(Color.WHITE)
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
        })
        textCol.addView(TextView(this).apply {
            text = "Zero-telemetry launcher · Verified Boot"
            setTextColor(Color.parseColor("#94A3B8"))
            textSize = 11f
        })

        val shieldBtn = Button(this).apply {
            text = "Shield"
            setTextColor(Color.parseColor("#050811"))
            background = cardDrawable("#38BDF8", "#38BDF8", 12)
            setPadding(dp(14), dp(6), dp(14), dp(6))
            setOnClickListener { openShieldPanel() }
        }

        shieldHeader.addView(textCol)
        shieldHeader.addView(shieldBtn)
        root.addView(shieldHeader)

        appGrid = GridLayout(this).apply {
            columnCount = 4
            useDefaultMargins = false
            setPadding(0, dp(16), 0, dp(16))
        }
        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            addView(appGrid)
        }
        root.addView(scroll)
        return root
    }

    private fun openShieldPanel() {
        val intent = Intent("org.callidusos.action.OPEN_SHIELD")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { startActivity(intent) }
    }

    private fun populateAppGrid() {
        appGrid.removeAllViews()
        val pm = packageManager
        val apps = queryInstalledApps()
        val tileMargin = dp(5)

        for (app in apps) {
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER_HORIZONTAL
                background = cardDrawable("#151F33", "#24324D", 16)
                setPadding(dp(6), dp(12), dp(6), dp(10))
                setOnClickListener { startActivity(app.launchIntent) }
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = GridLayout.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(tileMargin, tileMargin, tileMargin, tileMargin)
                }
            }

            val iconDrawable = runCatching { pm.getApplicationIcon(app.packageName) }.getOrNull()
            val iconView = ImageView(this).apply {
                layoutParams = LinearLayout.LayoutParams(dp(36), dp(36))
                if (iconDrawable != null) {
                    setImageDrawable(iconDrawable)
                }
            }
            val labelView = TextView(this).apply {
                text = app.label
                setTextColor(Color.parseColor("#E2E8F0"))
                textSize = 11f
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                gravity = Gravity.CENTER
                setPadding(0, dp(6), 0, 0)
            }

            tile.addView(iconView)
            tile.addView(labelView)
            appGrid.addView(tile)
        }
    }

    private fun queryInstalledApps(): List<LaunchableApp> {
        val pm = packageManager
        val mainIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return pm.queryIntentActivities(mainIntent, 0)
            .filter { it.activityInfo.packageName != packageName }
            .mapNotNull { info ->
                val pkg = info.activityInfo.packageName
                val intent = pm.getLaunchIntentForPackage(pkg) ?: return@mapNotNull null
                LaunchableApp(
                    label = info.loadLabel(pm).toString(),
                    packageName = pkg,
                    launchIntent = intent
                )
            }
            .distinctBy { it.packageName }
            .sortedBy { it.label.lowercase() }
    }
}
