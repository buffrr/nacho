import ExpoModulesCore

// Registers the native keyname vacuum loader (see KeynameVacuumLoader.swift and
// keyname-loader-spec). Props mirror the Android module: phase + two colours.
public class KeynameVacuumLoaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KeynameVacuumLoader")

    View(KeynameVacuumLoaderView.self) {
      Events("onFinished")

      Prop("phase") { (view: KeynameVacuumLoaderView, value: String) in
        view.setPhase(value)
      }
      Prop("foreground") { (view: KeynameVacuumLoaderView, value: String) in
        view.setForeground(value)
      }
      Prop("surface") { (view: KeynameVacuumLoaderView, value: String) in
        view.setSurface(value)
      }
    }
  }
}
