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

    Events("onReady", "onTime", "onEnd", "onPlaying", "onSkipEpisode", "onRepeatToggle", "onFavoriteToggle")

    OnCreate {
      Playback.emit = { name, body -> sendEvent(name, body) }
    }

    OnDestroy {
      Playback.emit = null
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
