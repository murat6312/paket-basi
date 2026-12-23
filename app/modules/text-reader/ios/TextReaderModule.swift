import ExpoModulesCore
import UIKit
import Vision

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

      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      // Amounts and codes are not words; language correction would "fix" them.
      request.usesLanguageCorrection = false
      let supported = (try? request.supportedRecognitionLanguages()) ?? []
      let wanted = ["tr-TR", "en-US"].filter { supported.contains($0) }
      if !wanted.isEmpty {
        request.recognitionLanguages = wanted
      }

      let handler = VNImageRequestHandler(cgImage: cgImage, orientation: CGImagePropertyOrientation(image.imageOrientation))
      try handler.perform([request])

      // Vision boxes are normalized to the upright image with the origin at the bottom left.
      let width = Double(image.size.width * image.scale)
      let height = Double(image.size.height * image.scale)
      let lines: [[String: Any]] = (request.results ?? []).compactMap { observation in
        guard let candidate = observation.topCandidates(1).first else { return nil }
        let box = observation.boundingBox
        // Slope of the top edge, clockwise positive as on Android (y grows downwards there, upwards here).
        let dx = Double(observation.topRight.x - observation.topLeft.x) * width
        let dy = Double(observation.topLeft.y - observation.topRight.y) * height
        return [
          "text": candidate.string,
          "x": Double(box.minX) * width,
          "y": (1 - Double(box.maxY)) * height,
          "w": Double(box.width) * width,
          "h": Double(box.height) * height,
          "angle": atan2(dy, dx) * 180 / Double.pi,
        ]
      }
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
