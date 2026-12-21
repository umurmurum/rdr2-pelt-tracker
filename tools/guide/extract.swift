import Foundation
import AppKit
import Vision
// extract <page> fx0 fy0 fx1 fy1 sx sy tx ty  -> JSON line {name, pts:[[x,y]...]} in app coords (2000-wide)
let a = CommandLine.arguments
let pg = NSBitmapImageRep(data: NSImage(contentsOfFile: a[1])!.tiffRepresentation!)!
let fx0 = Int(a[2])!, fy0 = Int(a[3])!, fx1 = Int(a[4])!, fy1 = Int(a[5])!
let sx = Double(a[6])!, sy = Double(a[7])!, tx = Double(a[8])!, ty = Double(a[9])!
let k = 2000.0 / 1400.0
// heading OCR
let hx0 = fx0, hy0 = max(0, fy0 - 42), hw = 330, hh = 36
let crop = pg.cgImage!.cropping(to: CGRect(x: hx0, y: hy0, width: hw, height: hh))!
let req = VNRecognizeTextRequest(); req.recognitionLevel = .accurate; req.usesLanguageCorrection = false
try VNImageRequestHandler(cgImage: crop).perform([req])
let name = (req.results ?? []).sorted { $0.boundingBox.minX < $1.boundingBox.minX }.compactMap { $0.topCandidates(1).first?.string }.joined(separator: " ")
var pts: [String] = []
for y in stride(from: fy0, through: fy1, by: 2) { for x in stride(from: fx0, through: fx1, by: 2) {
  let lx = Double(x - fx0), ly = Double(y - fy0)
  if lx < 100 && ly < 150 { continue }
  let c = pg.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
  let r = c.redComponent*255, g = c.greenComponent*255, b = c.blueComponent*255
  if r > 150 && g < 110 && b < 110 && r - g > 70 {
    pts.append(String(format: "[%.0f,%.0f]", (sx*lx+tx)*k, (sy*ly+ty)*k))
  }
}}
let safe = name.replacingOccurrences(of: "\"", with: "")
print("{\"page\":\"\(a[1].split(separator: "/").last!)\",\"frame\":[\(fx0),\(fy0)],\"name\":\"\(safe)\",\"t\":[\(sx),\(sy),\(tx),\(ty)],\"pts\":[\(pts.joined(separator: ","))]}")
