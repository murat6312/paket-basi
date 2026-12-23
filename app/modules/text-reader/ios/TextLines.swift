import Foundation
import Vision

/// Reads the text lines of an image with their positions, in pixels of the upright image with the origin at the top left.
/// Free of UIKit and Expo, so scripts/read-text-mac.swift can run the same code on a Mac.
func readTextLines(_ image: CGImage, orientation: CGImagePropertyOrientation, width: Double, height: Double) throws -> [[String: Any]] {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  // Amounts and codes are not words; language correction would "fix" them.
  request.usesLanguageCorrection = false
  let supported = (try? request.supportedRecognitionLanguages()) ?? []
  let wanted = ["tr-TR", "en-US"].filter { supported.contains($0) }
  if !wanted.isEmpty {
    request.recognitionLanguages = wanted
  }

  try VNImageRequestHandler(cgImage: image, orientation: orientation).perform([request])

  // Vision boxes are normalized to the upright image with the origin at the bottom left.
  return (request.results ?? []).compactMap { observation in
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
}
