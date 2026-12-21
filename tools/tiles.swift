import Foundation
import AppKit
import ImageIO
import UniformTypeIdentifiers
// tiles <src> <outDir> : app units 2000 x 1883; zoom z => 2000*2^z px wide; 256px JPEG tiles
let a = CommandLine.arguments
let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil)!
let img = CGImageSourceCreateImageAtIndex(src, 0, nil)!
let out = a[2]
let W = 2000.0, H = 1883.0, T = 256
let pad = CGColor(red: 223/255, green: 203/255, blue: 171/255, alpha: 1)
var total = 0
for z in -2...2 {
  let s = pow(2.0, Double(z))
  let pw = Int((W*s).rounded()), ph = Int((H*s).rounded())
  let cs = CGColorSpaceCreateDeviceRGB()
  let ctx = CGContext(data: nil, width: pw, height: ph, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(img, in: CGRect(x: 0, y: 0, width: pw, height: ph))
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
