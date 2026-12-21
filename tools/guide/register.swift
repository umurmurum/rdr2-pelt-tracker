import Foundation
import AppKit
// register <userMapSmall> <page> fx0 fy0 fx1 fy1 [overlayOut]
// Finds U = sx*(x-fx0)+tx, V = sy*(y-fy0)+ty mapping guide frame pixels onto the small user map.
let a = CommandLine.arguments
func load(_ p: String) -> NSBitmapImageRep { NSBitmapImageRep(data: NSImage(contentsOfFile: p)!.tiffRepresentation!)! }
let um = load(a[1]), pg = load(a[2])
let fx0 = Int(a[3])!, fy0 = Int(a[4])!, fx1 = Int(a[5])!, fy1 = Int(a[6])!
let UW = um.pixelsWide, UH = um.pixelsHigh
var uw = [UInt8](repeating: 0, count: UW*UH)
for y in 0..<UH { for x in 0..<UW {
  let c = um.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
  let r = c.redComponent*255, b = c.blueComponent*255
  if r > 120 && r < 195 && r - b < 32 { uw[y*UW+x] = 1 }
}}
var wp: [(Double, Double)] = [], lp: [(Double, Double)] = []
for y in stride(from: fy0, through: fy1, by: 3) { for x in stride(from: fx0, through: fx1, by: 3) {
  let c = pg.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
  let r = c.redComponent*255, g = c.greenComponent*255, b = c.blueComponent*255
  let lx = Double(x - fx0), ly = Double(y - fy0)
  if lx < 100 && ly < 150 { continue }
  if r > 70 && r < 140 && g >= r - 2 && g > b + 2 { wp.append((lx, ly)) }
  else if r > 140 && r - b > 30 && !(r > 150 && g < 110) { lp.append((lx, ly)) }
}}
func score(_ sx: Double, _ sy: Double, _ tx: Double, _ ty: Double) -> Double {
  var hw = 0, hl = 0
  for (x, y) in wp { let u = Int(sx*x+tx), v = Int(sy*y+ty); if u >= 0 && v >= 0 && u < UW && v < UH && uw[v*UW+u] == 1 { hw += 1 } }
  for (x, y) in lp { let u = Int(sx*x+tx), v = Int(sy*y+ty); if u >= 0 && v >= 0 && u < UW && v < UH && uw[v*UW+u] == 1 { hl += 1 } }
  return Double(hw)/Double(wp.count) - Double(hl)/Double(lp.count)
}
var best = (-9.0, 0.0, 0.0, 0.0, 0.0)
if let ini = ProcessInfo.processInfo.environment["INIT"] {
  let v = ini.split(separator: ",").map { Double($0)! }
  best = (score(v[0], v[0], v[1], v[2]), v[0], v[0], v[1], v[2])
} else {
for s in stride(from: 2.5, through: 5.0, by: 0.05) {
  for tx in stride(from: -500.0, through: 500.0, by: 6) { for ty in stride(from: -500.0, through: 500.0, by: 6) {
    let sc = score(s, s, tx, ty); if sc > best.0 { best = (sc, s, s, tx, ty) }
  }}
}
}
if ProcessInfo.processInfo.environment["FIXED"] != nil { print(String(format: "fixed score=%.4f", best.0)); exit(0) }
var (bs, sx, sy, tx, ty) = best
for _ in 0..<4 {
  var improved = false
  for dsx in [-0.02, -0.01, 0, 0.01, 0.02] { for dsy in [-0.02, -0.01, 0, 0.01, 0.02] {
    for dtx in stride(from: -12.0, through: 12.0, by: 1) { for dty in stride(from: -12.0, through: 12.0, by: 1) {
      let sc = score(sx+dsx, sy+dsy, tx+dtx, ty+dty)
      if sc > bs + 1e-9 { bs = sc; sx += dsx; sy += dsy; tx += dtx; ty += dty; improved = true }
    }}
  }}
  if !improved { break }
}
print(String(format: "score=%.3f sx=%.3f sy=%.3f tx=%.1f ty=%.1f  (water pts %d, land pts %d)", bs, sx, sy, tx, ty, wp.count, lp.count))
if a.count > 7 {
  let out = um.copy() as! NSBitmapImageRep
  for (x, y) in wp { let u = Int(sx*x+tx), v = Int(sy*y+ty); if u >= 0 && v >= 0 && u < UW && v < UH { out.setColor(NSColor(deviceRed: 0, green: 0.3, blue: 1, alpha: 1), atX: u, y: v) } }
  try! out.representation(using: .jpeg, properties: [:])!.write(to: URL(fileURLWithPath: a[7]))
}
