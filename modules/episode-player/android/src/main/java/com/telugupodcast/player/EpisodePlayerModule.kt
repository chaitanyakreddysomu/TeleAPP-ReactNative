package com.telugupodcast.player

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What the app code (src/lib/engine.android.ts) can call. The work is done in Playback.kt. */
class EpisodePlayerModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("EpisodePlayer")

    Events("onReady", "onTime", "onEnd", "onPlaying", "onSkipEpisode", "onRepeatToggle", "onFavoriteToggle", "onScreenRecording")

    OnCreate {
      Playback.emit = { name, body -> sendEvent(name, body) }
      RecordingGuard.onChange = { recording -> sendEvent("onScreenRecording", mapOf("recording" to recording)) }
      appContext.currentActivity?.let { RecordingGuard.start(it) }
    }

    OnDestroy {
      Playback.emit = null
      RecordingGuard.onChange = null
      RecordingGuard.stop()
    }

    // Android asks to watch for recordings only while the app is on screen.
    OnActivityEntersForeground {
      appContext.currentActivity?.let { RecordingGuard.start(it) }
    }

    OnActivityEntersBackground {
      RecordingGuard.stop()
    }

    /** For when the app opens while a recording already runs: that event came before anybody listened. */
    Function("isScreenRecording") {
      RecordingGuard.recording
    }

    AsyncFunction("load") { id: Int, uri: String, title: String, artist: String, artwork: String? ->
      Playback.load(context, id, uri, title, artist, artwork)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("play") {
      Playback.play(context)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("pause") {
      Playback.pause()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("seek") { seconds: Double ->
      Playback.seek(seconds)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("setSpeed") { speed: Float ->
      Playback.setSpeed(context, speed)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") {
      Playback.stop()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("setButtonState") { repeatMode: Int, favorite: Boolean ->
      Playback.setButtonState(repeatMode, favorite)
    }.runOnQueue(Queues.MAIN)
  }
}
