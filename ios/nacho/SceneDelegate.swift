import UIKit
import React

// iOS 26+ SDKs require apps to adopt the UIScene life cycle. React Native and
// Expo still start from a window-based AppDelegate, so we bridge: the
// AppDelegate builds the React Native factory, and the scene owns the window
// and hands it to the factory here. Deep links (nacho:// signing + nacho.io
// universal links) arrive on the scene in a scene-based app, so we forward
// them to RCTLinkingManager's application-based entry points.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
          let appDelegate = UIApplication.shared.delegate as? AppDelegate,
          let factory = appDelegate.reactNativeFactory else { return }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    appDelegate.window = window

    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: nil)

    // Deliver any URL/universal-link that cold-launched the app.
    for context in connectionOptions.urlContexts {
      RCTLinkingManager.application(
        UIApplication.shared, open: context.url, options: [:])
    }
    for activity in connectionOptions.userActivities
    where activity.activityType == NSUserActivityTypeBrowsingWeb {
      RCTLinkingManager.application(
        UIApplication.shared, continue: activity, restorationHandler: { _ in })
    }
  }

  // Custom scheme (nacho://) while the app is already running.
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    for context in URLContexts {
      RCTLinkingManager.application(
        UIApplication.shared, open: context.url, options: [:])
    }
  }

  // Universal links (nacho.io) while the app is already running.
  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    RCTLinkingManager.application(
      UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }
}
