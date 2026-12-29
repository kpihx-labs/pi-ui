package com.kui.wallpaper

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import java.io.File

/**
 * Minimal launcher with a single action: open the system live wallpaper picker
 * targeted at KuiWallpaperService, plus status of the loaded MP4.
 */
class MainActivity : Activity() {
    private var statusView: TextView? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val pad = dp(24)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#030304"))
            setPadding(pad, pad, pad, pad)
        }

        val title = TextView(this).apply {
            text = getString(R.string.app_name)
            textSize = 26f
            setTextColor(Color.parseColor("#e0e0e4"))
            typeface = Typeface.DEFAULT_BOLD
        }
        root.addView(title)

        val status = TextView(this).apply {
            text = buildStatus()
            textSize = 13f
            setTextColor(Color.parseColor("#9a9aa2"))
            setPadding(0, dp(16), 0, dp(28))
        }
        statusView = status
        root.addView(status)

        val button = Button(this).apply {
            text = getString(R.string.apply_wallpaper)
            textSize = 15f
            setTextColor(Color.parseColor("#f2f2f5"))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#1c1c22"))
                cornerRadius = dp(6).toFloat()
                setStroke(1, Color.parseColor("#3a3a44"))
            }
            setPadding(dp(20), dp(14), dp(20), dp(14))
            setOnClickListener { applyLiveWallpaper() }
        }
        root.addView(button)

        setContentView(root)
    }

    override fun onResume() {
        super.onResume()
        statusView?.text = buildStatus()
    }

    private fun buildStatus(): String {
        val privateFile = getExternalFilesDir(null)?.let { File(it, "wallpaper.mp4") }
        val publicFile = File("/sdcard/DCIM/K-UI-Wallpapers/kui-mobile-dark.mp4")
        val active = listOfNotNull(privateFile, publicFile).firstOrNull { it.isFile && it.length() > 0L }
        return if (active == null) {
            getString(R.string.status_missing, privateFile?.path ?: "")
        } else {
            val source = if (active == privateFile) getString(R.string.source_private) else getString(R.string.source_public)
            getString(R.string.status_ready, source, active.path, active.length() / 1024 / 1024)
        }
    }

    private fun applyLiveWallpaper() {
        val component = ComponentName(this, KuiWallpaperService::class.java)
        val key = "android.service.wallpaper.extra.LIVE_WALLPAPER_COMPONENT"
        val intent = Intent("android.service.wallpaper.CHANGE_LIVE_WALLPAPER").apply {
            if (Build.VERSION.SDK_INT >= 35) {
                putExtra(key, component)
            } else {
                putExtra(key, component.flattenToString())
            }
        }
        try {
            startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(this, getString(R.string.apply_failed), Toast.LENGTH_LONG).show()
        }
    }

    private fun dp(value: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics
    ).toInt()
}
