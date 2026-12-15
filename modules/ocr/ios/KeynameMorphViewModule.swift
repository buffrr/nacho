import ExpoModulesCore

// Registers the native keyname morph avatar (see KeynameMorphAvatar.swift and
// keyname-avatar-morph-spec). One prop: the name to show (morphs on change).
public class KeynameMorphViewModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KeynameMorphView")

    View(KeynameMorphView.self) {
      Prop("name") { (view: KeynameMorphView, value: String) in
        view.setName(value)
      }
      Prop("phase") { (view: KeynameMorphView, value: String) in
        view.setPhase(value)
      }
    }
  }
}
