import Foundation
import AppKit
import ImageIO
import UniformTypeIdentifiers
// tiles <src> <outDir> : app units 2000 x 1883; zoom z => 2000*2^z px wide; 256px JPEG tiles
// The image's edges fade into the page's map color (--map-bg in styles.css) over F app units,
// baked in here so the browser doesn't have to draw a fade on every frame.
// Build: swiftc -O tools/tiles.swift -o /tmp/maketiles && /tmp/maketiles map.jpg tiles
let a = CommandLine.arguments
let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil)!
let img = CGImageSourceCreateImageAtIndex(src, 0, nil)!
let out = a[2]
let W = 2000.0, H = 1883.0, T = 256
let BG: [Double] = [224, 204, 173], F = 240.0
let pad = CGColor(colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!, components: [BG[0]/255, BG[1]/255, BG[2]/255, 1])!
var total = 0
for z in -2...2 {
  let s = pow(2.0, Double(z))
  let pw = Int((W*s).rounded()), ph = Int((H*s).rounded())
  let cs = CGColorSpace(name: CGColorSpace.sRGB)! // sRGB, so tile colors match the page's CSS colors exactly
  let ctx = CGContext(data: nil, width: pw, height: ph, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(img, in: CGRect(x: 0, y: 0, width: pw, height: ph))
  // Edge fade: each side is a linear ramp from fully BG at the edge to clear at F; sides combine like stacked layers.
  let px = ctx.data!.assumingMemoryBound(to: UInt8.self), bpr = ctx.bytesPerRow
  let fw = F * s
  for y in 0..<ph {
    let ay = min(Double(y) + 0.5, Double(ph) - Double(y) - 0.5)
    let keepY = max(0, min(1, ay / fw))
    let rowNear = keepY < 1
    for x in 0..<pw {
      let ax = min(Double(x) + 0.5, Double(pw) - Double(x) - 0.5)
      if !rowNear && ax >= fw { continue }
      let keep = keepY * max(0, min(1, ax / fw)) // product of (1 - alpha) for the four sides that can reach this pixel
      let i = y * bpr + x * 4
      for c in 0..<3 { px[i + c] = UInt8((Double(px[i + c]) * keep + BG[c] * (1 - keep)).rounded()) }
    }
  }
  let scaled = ctx.makeImage()!
  let nx = (pw + T - 1) / T, ny = (ph + T - 1) / T
  for x in 0..<nx {
    let dir = "\(out)/\(z)/\(x)"
    try! FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
    for y in 0..<ny {
      let tc = CGContext(data: nil, width: T, height: T, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
      tc.setFillColor(pad); tc.fill(CGRect(x: 0, y: 0, width: T, height: T))
      let r = CGRect(x: x*T, y: y*T, width: min(T, pw - x*T), height: min(T, ph - y*T))
      let piece = scaled.cropping(to: r)!
      // CG origin is bottom-left; place the piece at the tile's top-left
      tc.draw(piece, in: CGRect(x: 0, y: T - Int(r.height), width: Int(r.width), height: Int(r.height)))
      let url = URL(fileURLWithPath: "\(dir)/\(y).jpg") as CFURL
      let d = CGImageDestinationCreateWithURL(url, UTType.jpeg.identifier as CFString, 1, nil)!
      CGImageDestinationAddImage(d, tc.makeImage()!, [kCGImageDestinationLossyCompressionQuality: 0.74] as CFDictionary)
      CGImageDestinationFinalize(d); total += 1
    }
  }
  print("z=\(z): \(pw)x\(ph), \(nx)x\(ny) tiles")
}
print("total \(total)")
