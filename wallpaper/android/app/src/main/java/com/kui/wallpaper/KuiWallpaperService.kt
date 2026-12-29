package com.kui.wallpaper

import android.content.res.Configuration
import android.media.MediaPlayer
import android.service.wallpaper.WallpaperService
import android.util.Log
import android.view.SurfaceHolder
import java.io.File

/**
 * Agnostic pi-mosaic live wallpaper engine with automatic Dark/Light switching.
 *
 * Selects wallpaper-dark.mp4 (D1 Obsidienne) in Dark mode and wallpaper-light.mp4
 * (L1 Brume) in Light mode from the app-private external files directory, with
 * fallback to wallpaper.mp4 or the public DCIM folder. Theme changes and
 * visibility transitions reload the matching video seamlessly.
 */
class KuiWallpaperService : WallpaperService() {

    private var activeEngine: PiEngine? = null

    override fun onCreateEngine(): Engine = PiEngine().also { activeEngine = it }

    override fun onDestroy() {
        activeEngine = null
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        activeEngine?.syncTheme()
    }

    private inner class PiEngine : Engine() {
        private var player: MediaPlayer? = null
        private var prepared = false
        private var visible = true
        private var activePath: String? = null
        private var holderRef: SurfaceHolder? = null

        override fun onCreate(surfaceHolder: SurfaceHolder) {
            super.onCreate(surfaceHolder)
            holderRef = surfaceHolder
            setTouchEventsEnabled(false)
        }

        override fun onSurfaceCreated(holder: SurfaceHolder) {
            super.onSurfaceCreated(holder)
            holderRef = holder
            startPlayback(holder)
        }

        override fun onVisibilityChanged(isVisible: Boolean) {
            visible = isVisible
            val target = resolveVideoFile(isDarkMode())
            if (visible && target?.path != activePath) {
                holderRef?.let { startPlayback(it) }
                return
            }
            val mp = player ?: return
            try {
                if (visible && prepared) {
                    if (!mp.isPlaying) mp.start()
                } else if (mp.isPlaying) {
                    mp.pause()
                }
            } catch (e: IllegalStateException) {
                Log.w(TAG, "Visibility transition skipped", e)
            }
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            super.onSurfaceDestroyed(holder)
            visible = false
            holderRef = null
            releasePlayer()
        }

        override fun onDestroy() {
            releasePlayer()
            super.onDestroy()
        }

        fun syncTheme() {
            val dark = isDarkMode()
            val target = resolveVideoFile(dark)
            Log.i(TAG, "Configuration changed: dark=$dark, target=${target?.path}")
            if (target?.path != activePath) {
                holderRef?.let { startPlayback(it) }
            }
        }

        private fun isDarkMode(): Boolean =
            (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
                Configuration.UI_MODE_NIGHT_YES

        private fun resolveVideoFile(dark: Boolean): File? {
            val privateDir = getExternalFilesDir(null)
            val themedPrivate = privateDir?.let { File(it, if (dark) "wallpaper-dark.mp4" else "wallpaper-light.mp4") }
            val publicDir = File("/sdcard/DCIM/K-UI-Wallpapers")
            val themedPublic = File(publicDir, if (dark) "kui-mobile-dark.mp4" else "kui-mobile-light.mp4")
            val fallbackPrivate = privateDir?.let { File(it, "wallpaper.mp4") }
            val fallbackPublic = File(publicDir, "kui-mobile-dark.mp4")
            val candidates = listOfNotNull(themedPrivate, themedPublic, fallbackPrivate, fallbackPublic)
            return candidates.firstOrNull { it.isFile && it.length() > 0L }
        }

        private fun startPlayback(holder: SurfaceHolder) {
            releasePlayer()
            val dark = isDarkMode()
            val video = resolveVideoFile(dark)
            if (video == null) {
                activePath = null
                Log.w(TAG, "No wallpaper video found for dark=$dark")
                return
            }
            activePath = video.path
            Log.i(TAG, "Loading ${video.path} (dark=$dark, ${video.length()} bytes)")
            val mp = MediaPlayer()
            player = mp
            try {
                mp.setDataSource(video.path)
                mp.setSurface(holder.surface)
                mp.setVideoScalingMode(MediaPlayer.VIDEO_SCALING_MODE_SCALE_TO_FIT_WITH_CROPPING)
                mp.isLooping = true
                mp.setVolume(0f, 0f)
                mp.setOnPreparedListener { ready ->
                    prepared = true
                    if (visible) {
                        try {
                            ready.start()
                        } catch (e: IllegalStateException) {
                            Log.w(TAG, "Start after prepare failed", e)
                        }
                    }
                }
                mp.setOnErrorListener { _, what, extra ->
                    Log.w(TAG, "MediaPlayer error what=$what extra=$extra")
                    releasePlayer()
                    true
                }
                mp.prepareAsync()
            } catch (e: Exception) {
                Log.w(TAG, "Unable to prepare ${video.path}", e)
                releasePlayer()
            }
        }

        private fun releasePlayer() {
            prepared = false
            player?.let { mp ->
                try {
                    if (mp.isPlaying) mp.stop()
                } catch (_: IllegalStateException) {
                }
                try {
                    mp.release()
                } catch (_: Exception) {
                }
            }
            player = null
        }
    }

    companion object {
        private const val TAG = "KuiWallpaper"
    }
}
