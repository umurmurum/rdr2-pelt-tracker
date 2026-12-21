// Shapes text with CoreText and writes the glyph outlines, so the names on the map are real type.
//   swiftc glyphs.swift -o glyphs && ./glyphs jobs.json out.json
// jobs: {"fonts":[{"id","path","wght"?}], "text":[["font","string"],...]}. All numbers come back in 1/1000 em, y down.
import Foundation
import CoreText
let a = CommandLine.arguments
let job = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: a[1]))) as! [String: Any]
var fonts: [String: CTFont] = [:]
for f in job["fonts"] as! [[String: Any]] {
  let ds = CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: f["path"] as! String) as CFURL) as! [CTFontDescriptor]
  var d = ds[0]
  if let w = f["wght"] as? Double { d = CTFontDescriptorCreateCopyWithAttributes(d, [kCTFontVariationAttribute: [2003265652: w]] as CFDictionary) }
  fonts[f["id"] as! String] = CTFontCreateWithFontDescriptor(d, 1000, nil)
}
var out: [String: Any] = [:], glyphs: [String: String] = [:], lines: [[Any]] = [], caps: [String: Double] = [:]
func n(_ v: CGFloat) -> String { String(Int(v.rounded())) }
for (k, f) in fonts { caps[k] = Double(CTFontGetCapHeight(f)) }
for t in job["text"] as! [[String]] {
  let f = fonts[t[0]]!, s = CFAttributedStringCreate(nil, t[1] as CFString, [kCTFontAttributeName: f, kCTLigatureAttributeName: 0] as CFDictionary)!
  let line = CTLineCreateWithAttributedString(s); var g: [[Any]] = []
  for r in CTLineGetGlyphRuns(line) as! [CTRun] {
    let c = CTRunGetGlyphCount(r); var gs = [CGGlyph](repeating: 0, count: c), ps = [CGPoint](repeating: .zero, count: c), ad = [CGSize](repeating: .zero, count: c), ix = [CFIndex](repeating: 0, count: c)
    CTRunGetGlyphs(r, CFRange(), &gs); CTRunGetPositions(r, CFRange(), &ps); CTRunGetAdvances(r, CFRange(), &ad); CTRunGetStringIndices(r, CFRange(), &ix)
    let rf = (CTRunGetAttributes(r) as NSDictionary)[kCTFontAttributeName as String] as! CTFont
    if CTFontCopyPostScriptName(rf) != CTFontCopyPostScriptName(f) { FileHandle.standardError.write("missing glyph in \(t)\n".data(using: .utf8)!) }
    for i in 0..<c {
      let id = "\(t[0]).\(gs[i])", b = CTFontGetBoundingRectsForGlyphs(f, .default, [gs[i]], nil, 1)
      g.append([id, Double(ps[i].x), Double(ad[i].width), ix[i], Double(b.minX), Double(b.maxX)])
      if glyphs[id] == nil {
        var p = ""
        CTFontCreatePathForGlyph(f, gs[i], nil)?.applyWithBlock { e in let q = e.pointee.points
          switch e.pointee.type {
          case .moveToPoint: p += "M\(n(q[0].x)) \(n(-q[0].y))"
          case .addLineToPoint: p += "L\(n(q[0].x)) \(n(-q[0].y))"
          case .addQuadCurveToPoint: p += "Q\(n(q[0].x)) \(n(-q[0].y)) \(n(q[1].x)) \(n(-q[1].y))"
          case .addCurveToPoint: p += "C\(n(q[0].x)) \(n(-q[0].y)) \(n(q[1].x)) \(n(-q[1].y)) \(n(q[2].x)) \(n(-q[2].y))"
          case .closeSubpath: p += "Z"
          @unknown default: break } }
        glyphs[id] = p
      }
    }
  }
  lines.append(g)
}
out["glyphs"] = glyphs; out["lines"] = lines; out["caps"] = caps
try! JSONSerialization.data(withJSONObject: out, options: [.sortedKeys]).write(to: URL(fileURLWithPath: a[2]))
