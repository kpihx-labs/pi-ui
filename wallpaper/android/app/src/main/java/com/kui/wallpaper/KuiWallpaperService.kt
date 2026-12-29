package com.kui.wallpaper

import android.media.MediaPlayer
import android.service.wallpaper.WallpaperService
import android.util.Log
import android.view.SurfaceHolder
import java.io.File

/**
 * Agnostic pi-mosaic live wallpaper engine.
 *
 * Loads a looping silent MP4 from the app-private external files directory first
 * (no storage permissions required), then falls back to the public DCIM folder.
 * Playback pauses while the wallpaper is not visible to conserve battery.
 */
class KuiWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = PiEngine()

    private inner class PiEngine : Engine() {
        private var player: MediaPlayer? = null
        private var prepared = false
        private var visible = true

        override fun onCreate(surfaceHolder: SurfaceHolder) {
            super.onCreate(surfaceHolder)
            setTouchEventsEnabled(false)
        }

        override fun onSurfaceCreated(holder: SurfaceHolder) {
            super.onSurfaceCreated(holder)
            startPlayback(holder)
        }

        override fun onVisibilityChanged(isVisible: Boolean) {
            visible = isVisible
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
            releasePlayer()
        }

        override fun onDestroy() {
            releasePlayer()
            super.onDestroy()
        }

        private fun resolveVideoFile(): File? {
            val candidates = listOfNotNull(
                getExternalFilesDir(null)?.let { File(it, "wallpaper.mp4") },
                File("/sdcard/DCIM/K-UI-Wallpapers/kui-mobile-dark.mp4")
            )
            return candidates.firstOrNull { it.isFile && it.length() > 0L }
        }

        private fun startPlayback(holder: SurfaceHolder) {
            releasePlayer()
            val video = resolveVideoFile()
            if (video == null) {
                Log.w(TAG, "No wallpaper.mp4 found in private or public directory")
                return
            }
            Log.i(TAG, "Loading ${video.path} (${video.length()} bytes)")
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
