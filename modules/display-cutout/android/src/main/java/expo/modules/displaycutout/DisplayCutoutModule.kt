package expo.modules.displaycutout

import android.graphics.RectF
import android.os.Build
import android.view.DisplayCutout
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Where the front camera sits in the top of the screen. Needs no permission. */
class DisplayCutoutModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DisplayCutout")

    // In dp: left, top, right, bottom. Null when the top edge has no camera in it.
    Function("getTop") {
      try {
        top()
      } catch (error: Exception) {
        null
      }
    }
  }

  private fun top(): List<Double>? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
    val activity = appContext.currentActivity ?: return null
    val cutout: DisplayCutout = activity.window.decorView.rootWindowInsets?.displayCutout ?: return null
    val rect = cutout.boundingRectTop
    if (rect.isEmpty) return null

    val bounds = RectF(rect)
    // The rectangle is often stretched up to the edge; the outline is the camera itself.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && cutout.boundingRects.size == 1) {
      val outline = RectF()
      cutout.cutoutPath?.computeBounds(outline, true)
      if (!outline.isEmpty && RectF.intersects(outline, bounds)) bounds.set(outline)
    }
    val density = activity.resources.displayMetrics.density.toDouble()
    return listOf(bounds.left, bounds.top, bounds.right, bounds.bottom).map { it / density }
  }
}
