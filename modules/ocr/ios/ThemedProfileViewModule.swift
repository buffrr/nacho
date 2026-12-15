import ExpoModulesCore

// Registers the native themed-profile view (see ThemedProfileView.swift and
// THEMED_PROFILE_SPEC.md). Props are JSON strings built in JS; onAction reports
// taps back. Keep the prop/event contract identical to the Android module.
public class ThemedProfileViewModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ThemedProfileView")

    View(ThemedProfileView.self) {
      Events("onAction")

      Prop("theme") { (view: ThemedProfileView, json: String) in
        view.setTheme(json)
      }
      Prop("profile") { (view: ThemedProfileView, json: String) in
        view.setProfile(json)
      }
      Prop("immersive") { (view: ThemedProfileView, value: Bool) in
        view.setImmersive(value)
      }
      Prop("hideHeader") { (view: ThemedProfileView, value: Bool) in
        view.setHideHeader(value)
      }
      Prop("topInset") { (view: ThemedProfileView, value: Double) in
        view.setTopInset(value)
      }
      Prop("bottomInset") { (view: ThemedProfileView, value: Double) in
        view.setBottomInset(value)
      }
    }
  }
}
