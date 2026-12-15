package expo.modules.ocr

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Android counterpart of the iOS KeynameMorphViewModule. Registers the native
// "KeynameMorphView"; one prop (the name to show, morphs on change).
class KeynameMorphViewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KeynameMorphView")

    View(KeynameMorphView::class) {
      Prop("name") { view: KeynameMorphView, v: String ->
        view.setName(v)
      }
      Prop("phase") { view: KeynameMorphView, v: String ->
        view.setPhase(v)
      }
    }
  }
}
