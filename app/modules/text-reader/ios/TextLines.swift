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

  let characters = VNDetectTextRectanglesRequest()
  characters.reportCharacterBoxes = true

  try VNImageRequestHandler(cgImage: image, orientation: orientation).perform([request, characters])

  // Vision often calls a tilted line level, so the tilt of the whole photo comes from where its characters sit.
  let tilt = photoTilt(characters.results ?? [], width: width, height: height)
  let cosine = cos(abs(tilt))
  let sine = sin(abs(tilt))

  // Vision boxes are normalized to the upright image with the origin at the bottom left.
  return (request.results ?? []).compactMap { observation in
    guard let candidate = observation.topCandidates(1).first else { return nil }
    let box = observation.boundingBox
    func side(_ from: CGPoint, _ to: CGPoint) -> Double {
      hypot(Double(to.x - from.x) * width, Double(to.y - from.y) * height)
    }
    let long = side(observation.topLeft, observation.topRight)
    let short = side(observation.topLeft, observation.bottomLeft)
    // The upright box around the tilted line, as Android reports it.
    let w = long * cosine + short * sine
    let h = long * sine + short * cosine
    return [
      "text": candidate.string,
      "x": Double(box.midX) * width - w / 2,
      "y": (1 - Double(box.midY)) * height - h / 2,
      "w": w,
      "h": h,
      "angle": tilt * 180 / Double.pi,
    ]
  }
}

/// Tilt of the photo in radians, clockwise positive: the median slope of the lines, each weighted by its width.
private func photoTilt(_ lines: [VNTextObservation], width: Double, height: Double) -> Double {
  var slopes: [(angle: Double, weight: Double)] = []
  for line in lines {
    let boxes = (line.characterBoxes ?? []).map { $0.boundingBox }
    let xs: [Double] = boxes.map { Double($0.midX) * width }
    let ys: [Double] = boxes.map { (1 - Double($0.midY)) * height }
    // A few characters say little about the slope.
    guard xs.count >= 4, let first = xs.first, let last = xs.last, last > first else { continue }
    let meanX = xs.reduce(0, +) / Double(xs.count)
    let meanY = ys.reduce(0, +) / Double(ys.count)
    var rise = 0.0
    var run = 0.0
    for (x, y) in zip(xs, ys) {
      rise += (x - meanX) * (y - meanY)
      run += (x - meanX) * (x - meanX)
    }
    slopes.append((angle: atan2(rise, run), weight: last - first))
  }
  slopes.sort { $0.angle < $1.angle }
  let half = slopes.reduce(0.0) { $0 + $1.weight } / 2
  var seen = 0.0
  for slope in slopes {
    seen += slope.weight
    if seen >= half { return slope.angle }
  }
  return 0
}
