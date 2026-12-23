// Temporary: compares three ways to measure the tilt of a photo with Vision.
import Foundation
import ImageIO
import Vision

func weightedMedian(_ v: [(Double, Double)]) -> Double {
  let s = v.sorted { $0.0 < $1.0 }
  let half = s.reduce(0) { $0 + $1.1 } / 2
  var seen = 0.0
  for x in s { seen += x.1; if seen >= half { return x.0 } }
  return 0
}
func slope(_ p: [(Double, Double)]) -> Double {
  let n = Double(p.count), mx = p.reduce(0) { $0 + $1.0 } / n, my = p.reduce(0) { $0 + $1.1 } / n
  let sxy = p.reduce(0) { $0 + ($1.0 - mx) * ($1.1 - my) }, sxx = p.reduce(0) { $0 + ($1.0 - mx) * ($1.0 - mx) }
  return sxx > 0 ? atan2(sxy, sxx) * 180 / Double.pi : 0
}

@main
struct Deneme {
  static func main() throws {
    for path in CommandLine.arguments.dropFirst() {
      guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil), let image = CGImageSourceCreateImageAtIndex(src, 0, nil) else { continue }
      let W = Double(image.width), H = Double(image.height)
      let read = VNRecognizeTextRequest(); read.usesLanguageCorrection = false; read.recognitionLanguages = ["tr-TR", "en-US"]
      let rects = VNDetectTextRectanglesRequest(); rects.reportCharacterBoxes = true
      let segment = VNDetectDocumentSegmentationRequest()
      let horizon = VNDetectHorizonRequest()
      try VNImageRequestHandler(cgImage: image, options: [:]).perform([read, rects, segment, horizon])
      var quad: [(Double, Double)] = [], words: [(Double, Double)] = [], chars: [(Double, Double)] = []
      var detail = ""
      for o in read.results ?? [] {
        guard let c = o.topCandidates(1).first else { continue }
        let w = Double(o.boundingBox.width) * W
        let a = atan2(Double(o.topLeft.y - o.topRight.y) * H, Double(o.topRight.x - o.topLeft.x) * W) * 180 / Double.pi
        quad.append((a, w))
        let parts = c.string.split(separator: " ")
        var ws = 0.0
        if parts.count > 1, let f = try? c.boundingBox(for: parts.first!.startIndex..<parts.first!.endIndex), let l = try? c.boundingBox(for: parts.last!.startIndex..<parts.last!.endIndex) {
          let dx = Double(l.boundingBox.midX - f.boundingBox.midX) * W, dy = Double(f.boundingBox.midY - l.boundingBox.midY) * H
          if dx > 40 { ws = atan2(dy, dx) * 180 / Double.pi; words.append((ws, dx)) }
        }
        detail += String(format: "    %6.2f %6.2f %@\n", a, ws, c.string)
      }
      for o in rects.results ?? [] {
        let p = (o.characterBoxes ?? []).map { (Double($0.boundingBox.midX) * W, (1 - Double($0.boundingBox.midY)) * H) }
        if p.count >= 4 { chars.append((slope(p), p.last!.0 - p.first!.0)) }
      }
      let doc = segment.results?.first.map { atan2(Double($0.topLeft.y - $0.topRight.y) * H, Double($0.topRight.x - $0.topLeft.x) * W) * 180 / Double.pi }
      let hor = horizon.results?.first.map { Double($0.angle) * 180 / Double.pi }
      print("ACI", URL(fileURLWithPath: path).lastPathComponent, String(format: "quad %.2f word %.2f (%d) char %.2f (%d)", weightedMedian(quad), weightedMedian(words), words.count, weightedMedian(chars), chars.count), "doc", doc ?? .nan, "horizon", hor ?? .nan)
      if path.contains("egik") || path.contains("odemeler-1") { print(detail) }
    }
  }
}
