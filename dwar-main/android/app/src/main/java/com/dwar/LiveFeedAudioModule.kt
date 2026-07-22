package com.dwar

import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class LiveFeedAudioModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "LiveFeedAudio"

  @ReactMethod
  fun activateMediaSpeaker() {
    val audioManager = reactContext.getSystemService(AudioManager::class.java) ?: return

    try {
      audioManager.stopBluetoothSco()
    } catch (_: Throwable) {
      // ignore
    }

    audioManager.isBluetoothScoOn = false
    audioManager.mode = AudioManager.MODE_NORMAL
    audioManager.isSpeakerphoneOn = true

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      try {
        val speaker =
          audioManager.availableCommunicationDevices.firstOrNull { device ->
            device.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
          }

        if (speaker != null) {
          audioManager.setCommunicationDevice(speaker)
        } else {
          audioManager.clearCommunicationDevice()
        }
      } catch (_: Throwable) {
        // ignore route-selection issues and keep the legacy speakerphone path
      }
    }

    reactApplicationContext.currentActivity?.setVolumeControlStream(AudioManager.STREAM_MUSIC)
  }

  @ReactMethod
  fun releaseMediaSpeaker() {
    val audioManager = reactContext.getSystemService(AudioManager::class.java) ?: return

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      try {
        audioManager.clearCommunicationDevice()
      } catch (_: Throwable) {
        // ignore
      }
    }

    audioManager.isSpeakerphoneOn = false
    audioManager.mode = AudioManager.MODE_NORMAL
    reactApplicationContext.currentActivity?.setVolumeControlStream(AudioManager.USE_DEFAULT_STREAM_TYPE)
  }
}
