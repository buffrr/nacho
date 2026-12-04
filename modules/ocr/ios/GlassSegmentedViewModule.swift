import ExpoModulesCore

// Registers the Liquid-Glass segmented control (see GlassSegmentedView.swift).
// Props: items (JSON [{key,label}]), selected (key), tint (label colour hex).
// onSelect reports the tapped key. Keep the contract identical to Android.
public class GlassSegmentedViewModule: Module {
  public func definition() -> ModuleDefinition {
    Name("GlassSegmentedView")

    View(GlassSegmentedView.self) {
      Events("onSelect")

      Prop("items") { (view: GlassSegmentedView, json: String) in
        view.setItems(json)
      }
      Prop("selected") { (view: GlassSegmentedView, value: String) in
        view.setSelected(value)
      }
      Prop("tint") { (view: GlassSegmentedView, value: String) in
        view.setTint(value)
      }
    }
  }
}
