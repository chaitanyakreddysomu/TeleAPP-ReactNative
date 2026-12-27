package com.telugupodcast.player

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.KeyEvent
import androidx.annotation.OptIn
import androidx.core.content.IntentCompat
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSourceBitmapLoader
import androidx.media3.session.CacheBitmapLoader
import androidx.media3.session.CommandButton
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/*
 * The player in the notification panel and on the lock screen, always in this order:
 * repeat mode, previous episode, play or pause, next episode, favorite.
 */

private val REPEAT_TOGGLE = SessionCommand("com.telugupodcast.REPEAT_TOGGLE", Bundle.EMPTY)
private val PREVIOUS = SessionCommand("com.telugupodcast.PREVIOUS", Bundle.EMPTY)
private val NEXT = SessionCommand("com.telugupodcast.NEXT", Bundle.EMPTY)
private val FAVORITE = SessionCommand("com.telugupodcast.FAVORITE", Bundle.EMPTY)

@OptIn(UnstableApi::class)
class PlaybackService : MediaSessionService() {
  private var session: MediaSession? = null

  override fun onCreate() {
    super.onCreate()
    // Without this, the notification/lock-screen small icon (the one next to the
    // track title, where Spotify shows its logo) falls back to media3's own
    // default - a stylised play button, confusingly shown even while playing.
    setMediaNotificationProvider(EpisodeNotification(this).apply { setSmallIcon(R.drawable.ic_notification) })
    session = MediaSession.Builder(this, Playback.player(this))
      .setId("episodes")
      .setCallback(Commands())
      .setMediaButtonPreferences(buttons())
      // Without this, artwork only loads from local files - a real episode's cover is a
      // remote https:// URL, so the lock screen/notification would show no art at all.
      .setBitmapLoader(CacheBitmapLoader(DataSourceBitmapLoader(this)))
      .apply { openApp()?.let { setSessionActivity(it) } }
      .build()
    // The repeat/favorite icons only know the real state once the app pushes it - this
    // redraws them right away whenever it does, instead of waiting for the next tap.
    Playback.onButtonStateChanged = { session?.setMediaButtonPreferences(buttons()) }
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

  /** The app was swiped away from the recent apps: stop the sound too. */
  override fun onTaskRemoved(rootIntent: Intent?) {
    Playback.disconnect()
    pauseAllPlayersAndStopSelf()
  }

  override fun onDestroy() {
    Playback.onButtonStateChanged = null
    session?.release()
    session = null
    super.onDestroy()
  }

  /** Tapping the notification opens the app. */
  private fun openApp(): PendingIntent? {
    val intent = packageManager.getLaunchIntentForPackage(packageName) ?: return null
    return PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  companion object {
    private fun button(icon: Int, name: String, command: SessionCommand, slot: Int) =
      CommandButton.Builder(icon).setDisplayName(name).setSessionCommand(command).setSlots(slot).build()

    /**
     * Android 13 and newer draw the panel themselves and place buttons by slot: "back" is just left
     * of play, "forward" just right of it, and the overflow ones go to the far left and the far right.
     * Rebuilt (not cached) so the repeat/favorite icons always match Playback's current state.
     */
    fun buttons(): ImmutableList<CommandButton> {
      val repeatIcon = when (Playback.repeatMode) {
        1 -> CommandButton.ICON_REPEAT_ONE
        2 -> CommandButton.ICON_REPEAT_ALL
        else -> CommandButton.ICON_REPEAT_OFF
      }
      val favoriteIcon = if (Playback.favorite) CommandButton.ICON_HEART_FILLED else CommandButton.ICON_HEART_UNFILLED
      return ImmutableList.of(
        button(repeatIcon, "Repeat", REPEAT_TOGGLE, CommandButton.SLOT_OVERFLOW),
        button(CommandButton.ICON_PREVIOUS, "Previous episode", PREVIOUS, CommandButton.SLOT_BACK),
        button(CommandButton.ICON_NEXT, "Next episode", NEXT, CommandButton.SLOT_FORWARD),
        button(favoriteIcon, "Favorite", FAVORITE, CommandButton.SLOT_OVERFLOW)
      )
    }
  }
}

/** Older phones, and some brands, show the buttons of the notification itself, from left to right. */
@OptIn(UnstableApi::class)
private class EpisodeNotification(context: Context) : DefaultMediaNotificationProvider(context) {
  override fun getMediaButtons(
    session: MediaSession,
    playerCommands: Player.Commands,
    mediaButtonPreferences: ImmutableList<CommandButton>,
    showPauseButton: Boolean
  ): ImmutableList<CommandButton> {
    val playPause = CommandButton.Builder(if (showPauseButton) CommandButton.ICON_PAUSE else CommandButton.ICON_PLAY)
      .setPlayerCommand(Player.COMMAND_PLAY_PAUSE)
      .setDisplayName(if (showPauseButton) "Pause" else "Play")
      .build()
    val (repeat, previous, next, favorite) = PlaybackService.buttons()
    return ImmutableList.of(repeat, previous, playPause, next, favorite)
  }
}

@OptIn(UnstableApi::class)
private class Commands : MediaSession.Callback {
  override fun onConnect(session: MediaSession, controller: MediaSession.ControllerInfo): MediaSession.ConnectionResult {
    val commands = MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS.buildUpon()
      .add(REPEAT_TOGGLE)
      .add(PREVIOUS)
      .add(NEXT)
      .add(FAVORITE)
      .build()
    // The player's own seek-back/forward and previous/next track commands would otherwise
    // show up too, in whatever order the OS picks, alongside (and scrambling) our buttons above.
    val playerCommands = MediaSession.ConnectionResult.DEFAULT_PLAYER_COMMANDS.buildUpon()
      .remove(Player.COMMAND_SEEK_BACK)
      .remove(Player.COMMAND_SEEK_FORWARD)
      .remove(Player.COMMAND_SEEK_TO_PREVIOUS)
      .remove(Player.COMMAND_SEEK_TO_NEXT)
      .build()
    return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
      .setAvailablePlayerCommands(playerCommands)
      .setAvailableSessionCommands(commands)
      .build()
  }

  override fun onCustomCommand(
    session: MediaSession,
    controller: MediaSession.ControllerInfo,
    customCommand: SessionCommand,
    args: Bundle
  ): ListenableFuture<SessionResult> {
    when (customCommand.customAction) {
      PREVIOUS.customAction -> Playback.askForEpisode(-1)
      NEXT.customAction -> Playback.askForEpisode(1)
      REPEAT_TOGGLE.customAction -> Playback.toggleRepeat()
      FAVORITE.customAction -> Playback.toggleFavorite()
      else -> return super.onCustomCommand(session, controller, customCommand, args)
    }
    return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
  }

  /** Next and previous on headphones and in the car change the episode too. */
  override fun onMediaButtonEvent(session: MediaSession, controllerInfo: MediaSession.ControllerInfo, intent: Intent): Boolean {
    val key = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_KEY_EVENT, KeyEvent::class.java) ?: return false
    val by = when (key.keyCode) {
      KeyEvent.KEYCODE_MEDIA_NEXT -> 1
      KeyEvent.KEYCODE_MEDIA_PREVIOUS -> -1
      else -> return false
    }
    if (key.action == KeyEvent.ACTION_DOWN && key.repeatCount == 0) Playback.askForEpisode(by)
    return true
  }
}
