package expo.modules.equalizer

import android.content.Context
import android.media.AudioManager
import android.media.audiofx.Equalizer
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Android's equalizer on the player's audio session. Every call is safe on a device without effects. */
class EqualizerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WitkinEqualizer")

    Function("getBands") {
      readBands()
    }

    Function("setEqualizer") { enabled: Boolean, levels: List<Int> ->
      update(enabled, levels)
    }
  }

  /** Centre frequencies (Hz) and level range (millibels), or null if there is no equalizer. */
  private fun readBands(): Map<String, Any>? = runCatching {
    val manager = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    // A throwaway session, so this works before anything has played.
    val probe = Equalizer(0, manager.generateAudioSessionId())
    try {
      val range = probe.bandLevelRange
      mapOf<String, Any>(
        "frequencies" to (0 until probe.numberOfBands).map { probe.getCenterFreq(it.toShort()) / 1000 },
        "min" to range[0].toInt(),
        "max" to range[1].toInt()
      )
    } finally {
      probe.release()
    }
  }.getOrNull()

  private fun update(enabled: Boolean, levels: List<Int>): Boolean = runCatching {
    // Written by the patched @rntp/player playback service.
    val session = System.getProperty("witkin.audioSessionId")?.toIntOrNull() ?: 0
    if (!enabled || session <= 0) {
      release()
      !enabled
    } else {
      if (session != attachedSession) {
        release()
        equalizer = Equalizer(0, session)
        attachedSession = session
      }
      equalizer?.let { effect ->
        for (band in 0 until minOf(levels.size, effect.numberOfBands.toInt())) {
          effect.setBandLevel(band.toShort(), levels[band].toShort())
        }
        effect.setEnabled(true)
      }
      true
    }
  }.getOrElse {
    release()
    false
  }

  private fun release() {
    runCatching { equalizer?.release() }
    equalizer = null
    attachedSession = 0
  }

  private companion object {
    // Outlives the module, so there is only ever one effect even after a JS reload.
    var equalizer: Equalizer? = null
    var attachedSession = 0
  }
}
