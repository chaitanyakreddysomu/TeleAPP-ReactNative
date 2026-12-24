package com.telugupodcast.player

import android.app.Activity
import android.os.Build
import android.view.WindowManager
import androidx.annotation.RequiresApi
import java.lang.ref.WeakReference
import java.util.function.Consumer

/**
 * Tells the app when its screen is being recorded, so it can cover itself with a black screen.
 * Screenshots stay allowed: the app is not marked as secure, it only hides while a recording runs.
 * Android 15 and newer only. Older Android has no way to tell a recording apart from a screenshot.
 */
object RecordingGuard {
  /** Sends true when a recording starts and false when it stops. */
  var onChange: ((Boolean) -> Unit)? = null

  private var watched: WeakReference<Activity>? = null
  /** Whether the screen is being recorded right now. */
  var recording = false
    private set

  private val callback = Consumer<Int> { state -> report(state == WindowManager.SCREEN_RECORDING_STATE_VISIBLE) }

  fun start(activity: Activity) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return
    stop()
    watch(activity)
  }

  fun stop() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return
    watched?.get()?.let { runCatching { it.windowManager.removeScreenRecordingCallback(callback) } }
    watched = null
  }

  @RequiresApi(Build.VERSION_CODES.VANILLA_ICE_CREAM)
  private fun watch(activity: Activity) {
    // Fails only without the permission in the manifest: then the app just is not covered.
    runCatching {
      val state = activity.windowManager.addScreenRecordingCallback(activity.mainExecutor, callback)
      watched = WeakReference(activity)
      report(state == WindowManager.SCREEN_RECORDING_STATE_VISIBLE)
    }
  }

  private fun report(now: Boolean) {
    if (now == recording) return
    recording = now
    // A screen recorder can also pick up the speaker through the microphone.
    if (now) Playback.pause()
    onChange?.invoke(now)
  }
}
