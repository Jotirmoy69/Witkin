package expo.modules.audiooutput

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.os.bundleOf
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Names the Bluetooth device that music is playing through. Needs no permission. */
class AudioOutputModule : Module() {
  private var callback: AudioDeviceCallback? = null

  private val audioManager: AudioManager?
    get() = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

  override fun definition() = ModuleDefinition {
    Name("AudioOutput")

    Events("onChange")

    Function("getBluetoothName") {
      bluetoothName()
    }

    OnStartObserving("onChange") {
      val listener = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) {
          notifyChange()
        }

        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) {
          notifyChange()
        }
      }
      audioManager?.registerAudioDeviceCallback(listener, Handler(Looper.getMainLooper()))
      callback = listener
    }

    OnStopObserving("onChange") {
      callback?.let { audioManager?.unregisterAudioDeviceCallback(it) }
      callback = null
    }
  }

  private fun notifyChange() {
    sendEvent("onChange", bundleOf())
  }

  private fun bluetoothName(): String? {
    val manager = audioManager ?: return null
    val outputs: List<AudioDeviceInfo> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      // Where media is actually routed.
      manager.getAudioDevicesForAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build()
      )
    } else {
      val connected = manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).toList()
      // A plugged-in headset takes over from Bluetooth.
      if (connected.any { it.type in WIRED }) emptyList() else connected
    }
    return outputs.firstOrNull { it.type in BLUETOOTH }?.productName?.toString()?.takeIf { it.isNotBlank() }
  }

  private companion object {
    val BLUETOOTH = setOf(
      AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
      AudioDeviceInfo.TYPE_BLE_HEADSET,
      AudioDeviceInfo.TYPE_BLE_SPEAKER,
      AudioDeviceInfo.TYPE_HEARING_AID
    )
    val WIRED = setOf(
      AudioDeviceInfo.TYPE_WIRED_HEADSET,
      AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
      AudioDeviceInfo.TYPE_USB_HEADSET
    )
  }
}
