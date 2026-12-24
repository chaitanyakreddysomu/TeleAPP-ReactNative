package com.telugupodcast.player

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.core.content.ContextCompat
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.extractor.DefaultExtractorsFactory
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture

/**
 * The one sound player of the app. The app code and the notification (PlaybackService)
 * both use it. Everything here runs on the main thread.
 */
@OptIn(UnstableApi::class)
@SuppressLint("StaticFieldLeak") // Only ever holds the application context.
object Playback {
  private const val TICK_MS = 250L
  private const val SKIP_MS = 10_000L
  private const val TIMEOUT_MS = 20_000

  /** Sends an event to the app code. */
  var emit: ((String, Map<String, Any?>) -> Unit)? = null

  /** Current state of the notification's repeat and favorite buttons - the app pushes these, so the icon shown always matches the real state. 0 = off, 1 = track, 2 = list. */
  var repeatMode = 0
    private set
  var favorite = false
    private set

  /** PlaybackService sets this, so a state change from the app can redraw the notification's buttons right away. */
  var onButtonStateChanged: (() -> Unit)? = null

  fun setButtonState(repeatMode: Int, favorite: Boolean) {
    this.repeatMode = repeatMode
    this.favorite = favorite
    onButtonStateChanged?.invoke()
  }

  private var player: ExoPlayer? = null
  private var connection: ListenableFuture<MediaController>? = null

  /** Number of the last `load`. Events carry it, so the app can ignore those of an older episode. */
  private var loadId = 0
  private var ready = false

  private val handler = Handler(Looper.getMainLooper())
  private val tick = object : Runnable {
    override fun run() {
      sendTime()
      handler.postDelayed(this, TICK_MS)
    }
  }

  fun player(context: Context): ExoPlayer = player ?: create(context.applicationContext).also { player = it }

  fun load(context: Context, id: Int, uri: String, title: String, artist: String, artwork: String?) {
    val p = player(context)
    loadId = id
    ready = false
    val info = MediaMetadata.Builder()
      .setTitle(title)
      .setArtist(artist)
      .setMediaType(MediaMetadata.MEDIA_TYPE_PODCAST_EPISODE)
      .setIsPlayable(true)
      .setArtworkUri(artwork?.let { resolve(context, it, "drawable") })
      .build()
    p.setMediaItem(
      MediaItem.Builder().setMediaId(id.toString()).setUri(resolve(context, uri, "raw")).setMediaMetadata(info).build()
    )
    p.prepare()
    connect(context)
  }

  fun play(context: Context) {
    val p = player(context)
    connect(context)
    // After an error or at the end, the player has to be woken up first.
    if (p.playbackState == Player.STATE_IDLE) p.prepare()
    if (p.playbackState == Player.STATE_ENDED) p.seekTo(0)
    p.play()
  }

  fun pause() {
    player?.pause()
  }

  fun seek(seconds: Double) {
    player?.seekTo((seconds * 1000).toLong().coerceAtLeast(0))
  }

  fun setSpeed(context: Context, speed: Float) {
    player(context).playbackParameters = PlaybackParameters(speed, 1f)
  }

  /** Stops the sound and removes the notification. */
  fun stop() {
    player?.let {
      it.pause()
      it.stop()
      it.clearMediaItems()
    }
  }

  /** The previous and next buttons of the notification: only the app knows which episodes are unlocked. */
  fun askForEpisode(by: Int) {
    emit?.invoke("onSkipEpisode", mapOf("by" to by))
  }

  /** The repeat and favorite buttons of the notification: only the app knows the current repeat mode/favorites list. */
  fun toggleRepeat() {
    emit?.invoke("onRepeatToggle", emptyMap())
  }

  fun toggleFavorite() {
    emit?.invoke("onFavoriteToggle", emptyMap())
  }

  fun disconnect() {
    connection?.let { MediaController.releaseFuture(it) }
    connection = null
  }

  /** Connecting starts PlaybackService, which shows the notification. */
  private fun connect(context: Context) {
    if (connection != null) return
    val app = context.applicationContext
    val token = SessionToken(app, ComponentName(app, PlaybackService::class.java))
    val future = MediaController.Builder(app, token)
      .setListener(object : MediaController.Listener {
        override fun onDisconnected(controller: MediaController) {
          connection = null
        }
      })
      .buildAsync()
    connection = future
    future.addListener({
      // Could not connect: try again with the next play or load.
      val failed = runCatching { future.get() }.isFailure
      if (failed && connection === future) connection = null
    }, ContextCompat.getMainExecutor(app))
  }

  private fun create(context: Context): ExoPlayer {
    val http = DefaultHttpDataSource.Factory()
      .setAllowCrossProtocolRedirects(true)
      .setConnectTimeoutMs(TIMEOUT_MS)
      .setReadTimeoutMs(TIMEOUT_MS)
    // Lets mp3 files without a seek table be moved forward and back too.
    val formats = DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true)
    val sources = DefaultMediaSourceFactory(DefaultDataSource.Factory(context, http), formats)
    val speech = AudioAttributes.Builder()
      .setUsage(C.USAGE_MEDIA)
      .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
      // Screen recorders and other apps get silence instead of the episode (Android 10 and newer).
      .setAllowedCapturePolicy(C.ALLOW_CAPTURE_BY_NONE)
      .build()

    return ExoPlayer.Builder(context)
      .setMediaSourceFactory(sources)
      .setLooper(Looper.getMainLooper())
      .setAudioAttributes(speech, true)
      .setHandleAudioBecomingNoisy(true)
      .setWakeMode(C.WAKE_MODE_NETWORK)
      .setSeekBackIncrementMs(SKIP_MS)
      .setSeekForwardIncrementMs(SKIP_MS)
      .build()
      .apply { addListener(events) }
  }

  private val events = object : Player.Listener {
    override fun onPlaybackStateChanged(playbackState: Int) {
      if (playbackState == Player.STATE_READY && !ready) {
        ready = true
        send("onReady", mapOf("duration" to duration()))
      }
      if (playbackState == Player.STATE_ENDED) send("onEnd")
    }

    override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
      send("onPlaying", mapOf("playing" to playWhenReady))
    }

    override fun onIsPlayingChanged(isPlaying: Boolean) {
      handler.removeCallbacks(tick)
      if (isPlaying) handler.post(tick)
    }

    override fun onPositionDiscontinuity(old: Player.PositionInfo, new: Player.PositionInfo, reason: Int) {
      // Also keeps the app right when somebody seeks in the notification while it is paused.
      if (reason == Player.DISCONTINUITY_REASON_SEEK) sendTime()
    }

    override fun onPlayerError(error: PlaybackException) {
      // Shows "play" instead of "pause", so the listener can try again.
      player?.pause()
    }
  }

  private fun sendTime() {
    val p = player ?: return
    if (ready) send("onTime", mapOf("time" to p.currentPosition / 1000.0, "duration" to duration()))
  }

  /** In seconds, 0 while it is not known. */
  private fun duration(): Double {
    val ms = player?.duration ?: C.TIME_UNSET
    return if (ms == C.TIME_UNSET) 0.0 else ms / 1000.0
  }

  private fun send(name: String, body: Map<String, Any?> = emptyMap()) {
    emit?.invoke(name, body + ("id" to loadId))
  }

  /** Files inside the installed app arrive as a bare name. Links are used as they are. */
  private fun resolve(context: Context, uri: String, folder: String): Uri {
    if (uri.contains("://")) return Uri.parse(uri)
    @SuppressLint("DiscouragedApi")
    val id = context.resources.getIdentifier(uri, folder, context.packageName)
    return Uri.parse("android.resource://${context.packageName}/$id")
  }
}
