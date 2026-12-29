package com.kui.wallpaper

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.res.Configuration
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
 * targeted at KuiWallpaperService, plus status of both dark and light videos.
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

    private fun isDarkMode(): Boolean =
        (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES

    private fun firstExisting(vararg candidates: File?): File? =
        candidates.firstOrNull { it != null && it.isFile && it.length() > 0L }

    private fun describe(file: File?): String =
        if (file == null) getString(R.string.video_missing)
        else getString(R.string.video_ready, sourceLabel(file), file.length() / 1024 / 1024)

    private fun sourceLabel(file: File): String {
        val privateDir = getExternalFilesDir(null)
        return if (privateDir != null && file.parentFile?.canonicalPath == privateDir.canonicalPath) {
            getString(R.string.source_private)
        } else {
            getString(R.string.source_public)
        }
    }

    private fun buildStatus(): String {
        val privateDir = getExternalFilesDir(null)
        val publicDir = File("/sdcard/DCIM/K-UI-Wallpapers")
        val fallback = privateDir?.let { File(it, "wallpaper.mp4") }
        val dark = firstExisting(
            privateDir?.let { File(it, "wallpaper-dark.mp4") },
            File(publicDir, "kui-mobile-dark.mp4"),
            fallback,
        )
        val light = firstExisting(
            privateDir?.let { File(it, "wallpaper-light.mp4") },
            File(publicDir, "kui-mobile-light.mp4"),
            fallback,
        )
        val mode = getString(if (isDarkMode()) R.string.theme_dark else R.string.theme_light)
        return getString(R.string.status_auto, mode, describe(dark), describe(light))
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
