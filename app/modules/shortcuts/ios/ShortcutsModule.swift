import ExpoModulesCore
import UIKit

/// The link of the shortcut that was tapped (holding the app's icon), kept until the app asks for it: when the tap
/// starts the app there is no JavaScript yet to send it to.
private var tapped: String?

public class ShortcutsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Shortcuts")

    Function("take") { () -> String? in
      defer { tapped = nil }
      return tapped
    }
  }
}

public class ShortcutsAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    tapped = shortcutItem.type
    completionHandler(true)
  }
}
