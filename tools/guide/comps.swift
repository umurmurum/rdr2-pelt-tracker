import Foundation
import AppKit
// comps <image> x0 y0 x1 y1 mode minArea
// mode: water (mini-map dark teal), red (habitat dots), mapwater (user's map grey water), color x y (print color)
let a = CommandLine.arguments
let rep = NSBitmapImageRep(data: NSImage(contentsOfFile: a[1])!.tiffRepresentation!)!
func rgb(_ x: Int, _ y: Int) -> (Double, Double, Double) {
  let c = rep.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
  return (c.redComponent*255, c.greenComponent*255, c.blueComponent*255)
}
if a[2] == "color" {
  for i in stride(from: 3, to: a.count, by: 2) { let p = rgb(Int(a[i])!, Int(a[i+1])!); print(a[i], a[i+1], Int(p.0), Int(p.1), Int(p.2)) }
  exit(0)
}
let x0 = Int(a[2])!, y0 = Int(a[3])!, x1 = Int(a[4])!, y1 = Int(a[5])!, mode = a[6], minA = Int(a[7])!
let W = x1-x0+1, H = y1-y0+1
var m = [Bool](repeating: false, count: W*H)
for y in 0..<H { for x in 0..<W {
  let (r,g,b) = rgb(x0+x, y0+y)
  var hit = false
  switch mode {
  case "red": hit = r > 150 && g < 110 && b < 110 && r - g > 70
  case "water": hit = r > 70 && r < 140 && g >= r - 2 && g > b + 2
  case "mapwater": hit = abs(r-g) < 12 && abs(g-b) < 14 && r > 120 && r < 200 && b >= r - 8
  default: hit = false
  }
  m[y*W+x] = hit
}}
var seen = [Bool](repeating: false, count: W*H)
var res: [(Int, Double, Double, Int, Int, Int, Int)] = []
for s in 0..<(W*H) where m[s] && !seen[s] {
  var st = [s]; seen[s] = true; var n = 0; var sx = 0.0, sy = 0.0; var mnx = Int.max, mny = Int.max, mxx = 0, mxy = 0
  while let p = st.popLast() {
    let px = p % W, py = p / W; n += 1; sx += Double(px); sy += Double(py)
    mnx = min(mnx,px); mny = min(mny,py); mxx = max(mxx,px); mxy = max(mxy,py)
    for (dx,dy) in [(1,0),(-1,0),(0,1),(0,-1)] {
      let nx = px+dx, ny = py+dy
      if nx >= 0 && ny >= 0 && nx < W && ny < H { let q = ny*W+nx; if m[q] && !seen[q] { seen[q] = true; st.append(q) } }
    }
  }
  if n >= minA { res.append((n, sx/Double(n)+Double(x0), sy/Double(n)+Double(y0), mnx+x0, mny+y0, mxx+x0, mxy+y0)) }
}
for r in res.sorted(by: { $0.0 > $1.0 }).prefix(40) {
  print(String(format: "area %6d  c=(%.1f, %.1f)  bbox=%d,%d-%d,%d", r.0, r.1, r.2, r.3, r.4, r.5, r.6))
}
