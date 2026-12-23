// Reads images with the iPhone's text reader on a Mac and writes the lines as JSON, the format of test-fixtures/ocr:
//   swiftc -parse-as-library -o /tmp/read-text scripts/read-text-mac.swift modules/text-reader/ios/TextLines.swift
//   /tmp/read-text <output folder> <image> [image ...]
import Foundation
import ImageIO

@main
struct ReadText {
  static func main() throws {
    let args = CommandLine.arguments
    let folder = URL(fileURLWithPath: args[1])
    for path in args.dropFirst(2) {
      let url = URL(fileURLWithPath: path)
      guard let source = CGImageSourceCreateWithURL(url as CFURL, nil), let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        print("cannot open \(path)")
        continue
      }
      let width = Double(image.width)
      let height = Double(image.height)
      let lines = try readTextLines(image, orientation: .up, width: width, height: height).map { line in
        line.mapValues { value in (value as? Double).map { ($0 * 100).rounded() / 100 } ?? value }
      }
      let json = try JSONSerialization.data(withJSONObject: ["width": width, "height": height, "lines": lines], options: [.sortedKeys])
      let name = url.deletingPathExtension().lastPathComponent
      try json.write(to: folder.appendingPathComponent("\(name).json"))
      print("\(name): \(lines.count) lines")
    }
  }
}
