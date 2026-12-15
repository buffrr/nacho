package expo.modules.ocr

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Android counterpart of the iOS KeynameVacuumLoaderModule. Registers the native
// "KeynameVacuumLoader" view; same prop/event contract as iOS.
class KeynameVacuumLoaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KeynameVacuumLoader")

    View(KeynameVacuumLoaderView::class) {
      Events("onFinished")

      Prop("phase") { view: KeynameVacuumLoaderView, v: String ->
        view.setPhase(v)
      }
      Prop("foreground") { view: KeynameVacuumLoaderView, v: String ->
        view.setForeground(v)
      }
      Prop("surface") { view: KeynameVacuumLoaderView, v: String ->
        view.setSurface(v)
      }
    }
  }
}
