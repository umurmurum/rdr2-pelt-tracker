import Foundation
import AppKit
// frames <image> axis(x|y) from to across0 across1 : mean luminance per line, print local minima below threshold
let a = CommandLine.arguments
let rep = NSBitmapImageRep(data: NSImage(contentsOfFile: a[1])!.tiffRepresentation!)!
let axis = a[2]; let f = Int(a[3])!, t = Int(a[4])!, c0 = Int(a[5])!, c1 = Int(a[6])!
var vals: [Double] = []
for i in f...t {
  var s = 0.0
  for j in stride(from: c0, through: c1, by: 2) {
    let (x,y) = axis == "x" ? (i,j) : (j,i)
    let c = rep.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
    s += 0.299*c.redComponent + 0.587*c.greenComponent + 0.114*c.blueComponent
  }
  vals.append(s / Double((c1-c0)/2+1) * 255)
}
var out: [String] = []
for k in 1..<(vals.count-1) where vals[k] < vals[k-1] && vals[k] <= vals[k+1] && vals[k] < 150 {
  out.append("\(f+k):\(Int(vals[k]))")
}
print(out.joined(separator: " "))
