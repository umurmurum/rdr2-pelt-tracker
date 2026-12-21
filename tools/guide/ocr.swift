import Foundation
import Vision
import AppKit

let args = CommandLine.arguments
let inDir = args[1], outDir = args[2]
let files = try FileManager.default.contentsOfDirectory(atPath: inDir).filter { $0.hasSuffix(".jpg") }.sorted()
for f in files {
    let url = URL(fileURLWithPath: inDir).appendingPathComponent(f)
    guard let img = NSImage(contentsOf: url),
          let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { continue }
    let req = VNRecognizeTextRequest()
    req.recognitionLevel = .accurate
    req.usesLanguageCorrection = true
    try VNImageRequestHandler(cgImage: cg).perform([req])
    let obs = (req.results ?? []).sorted { a, b in
        abs(a.boundingBox.midY - b.boundingBox.midY) > 0.01 ? a.boundingBox.midY > b.boundingBox.midY : a.boundingBox.minX < b.boundingBox.minX
    }
    let text = obs.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    let out = URL(fileURLWithPath: outDir).appendingPathComponent(f.replacingOccurrences(of: ".jpg", with: ".txt"))
    try text.write(to: out, atomically: true, encoding: .utf8)
}
print("done \(files.count)")
