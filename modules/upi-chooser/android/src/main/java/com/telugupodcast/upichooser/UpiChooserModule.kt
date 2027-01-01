package com.telugupodcast.upichooser

import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * A plain `Linking.openURL("upi://...")` goes straight to whatever app
 * Android (or the user) set as the default handler for that scheme - on some
 * phones that's Samsung Pay, which can reject this app's collect requests
 * after the PIN is entered ("transaction not allowed"). Intent.createChooser
 * forces the picker every time, bypassing that default, so the user can pick
 * GPay/PhonePe/etc. instead - see coins.tsx's payWithUpi(), which calls this.
 */
class UpiChooserModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UpiChooser")

    Function("open") { uri: String, title: String ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val view = Intent(Intent.ACTION_VIEW, Uri.parse(uri))
      activity.startActivity(Intent.createChooser(view, title))
    }
  }
}
