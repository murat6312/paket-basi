import ExpoModulesCore
import ImageIO
import UIKit

public class TextReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextReader")

    AsyncFunction("recognize") { (uri: String) async throws -> [String: Any] in
      guard let url = URL(string: uri),
        let data = try? Data(contentsOf: url),
        let image = UIImage(data: data),
        let cgImage = image.cgImage
      else {
        throw ImageLoadException(uri)
      }

      let width = Double(image.size.width * image.scale)
      let height = Double(image.size.height * image.scale)
      let lines = try readTextLines(
        cgImage, orientation: CGImagePropertyOrientation(image.imageOrientation), width: width, height: height)
      return ["width": width, "height": height, "lines": lines]
    }
  }
}

internal final class ImageLoadException: GenericException<String> {
  override var reason: String {
    "Could not read image at \(param)"
  }
}

extension CGImagePropertyOrientation {
  init(_ orientation: UIImage.Orientation) {
    switch orientation {
    case .up: self = .up
    case .upMirrored: self = .upMirrored
    case .down: self = .down
    case .downMirrored: self = .downMirrored
    case .left: self = .left
    case .leftMirrored: self = .leftMirrored
    case .right: self = .right
    case .rightMirrored: self = .rightMirrored
    @unknown default: self = .up
    }
  }
}
