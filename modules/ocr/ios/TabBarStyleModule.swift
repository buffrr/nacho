import ExpoModulesCore
import UIKit

// Forces the native tab bar's appearance (iOS 26 Liquid Glass) to a given
// interface style, so a dark themed profile page gets a dark tab bar instead of
// the system-light glass. The bar tints from its own userInterfaceStyle, which
// only native code can override; JS calls set("dark" | "light" | "unspecified")
// on enter / reset on leave. See src/tabBarStyle.ts and ThemedProfileNative.
public class TabBarStyleModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TabBarStyle")

    Function("set") { (style: String) in
      let resolved: UIUserInterfaceStyle =
        style == "dark" ? .dark : style == "light" ? .light : .unspecified
      DispatchQueue.main.async {
        for tabBarController in Self.tabBarControllers() {
          tabBarController.tabBar.overrideUserInterfaceStyle = resolved
          tabBarController.setNeedsStatusBarAppearanceUpdate()
        }
      }
    }

    // Hide / show the native tab bar — themed profile pages go fully immersive
    // (no bar, no native header, a custom back button) and restore it on leave.
    Function("setHidden") { (hidden: Bool) in
      DispatchQueue.main.async {
        for tabBarController in Self.tabBarControllers() {
          tabBarController.tabBar.isHidden = hidden
          tabBarController.tabBar.alpha = hidden ? 0 : 1
        }
      }
    }
  }

  // Every UITabBarController reachable from the connected window scenes.
  private static func tabBarControllers() -> [UITabBarController] {
    var found: [UITabBarController] = []
    for scene in UIApplication.shared.connectedScenes {
      guard let windowScene = scene as? UIWindowScene else { continue }
      for window in windowScene.windows {
        collect(from: window.rootViewController, into: &found)
      }
    }
    return found
  }

  private static func collect(from vc: UIViewController?, into found: inout [UITabBarController]) {
    guard let vc = vc else { return }
    if let tabBar = vc as? UITabBarController { found.append(tabBar) }
    for child in vc.children { collect(from: child, into: &found) }
    collect(from: vc.presentedViewController, into: &found)
  }
}
