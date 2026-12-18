import ExpoModulesCore
import SwiftUI
import UIKit
import CoreImage.CIFilterBuiltins

// Native themed-profile renderer (see THEMED_PROFILE_SPEC.md). A PURE renderer:
// decodes `theme` + `profile` JSON built in JS and draws with SwiftUI's native
// List — including scrollContentBackground(.hidden), which @expo/ui's Form can't
// do, so the themed background actually fills. No logic here; taps are reported
// to JS via onAction. Keep this in lockstep with the Android/Compose version.

// MARK: - Decoded models (mirror src/profileTheme Tokens + the profile JSON)

private struct TGradient: Decodable { let from: String; let to: String; let toStop: Double }
private struct TBackground: Decodable { let color: String; let gradient: TGradient?; let radial: Bool }
private struct TLink: Decodable { let fill: String?; let text: String; let borderColor: String?; let borderWidth: Double; let shadow: String; let shadowColor: String?; let radius: Double; let clipped: Bool; let clipSize: Double; let gap: Double }
private struct TPay: Decodable { let fill: String?; let text: String; let borderColor: String?; let borderWidth: Double; let shadow: String; let shadowColor: String?; let glow: String? }
private struct TSeal: Decodable { let fill: String; let tick: String; let outline: String? }
private struct TSovereign: Decodable { let fill: String; let outline: String? }
private struct TPicture: Decodable { let shape: String; let ring: Bool; let outline: String?; let glow: String? }
private struct TFx: Decodable { let wobble: Bool; let scanlines: String?; let glow: String? }
private struct TFont: Decodable { let name: String }
// The profile tint (profileTint.ts TintTokens): a hue + strength resolved to six
// colours + a wash. Decodes only the stored fields; the old-shaped accessors below
// are computed so the one Default layout keeps rendering, recoloured by the tint.
private struct Theme: Decodable {
  let isDefault: Bool
  let dark: Bool
  let page: String
  let wash: String
  let row: String
  let line: String
  let secondary: String
  let button: String
  let text: String
  let payBg: String
  let payText: String

  var background: TBackground { TBackground(color: page, gradient: nil, radial: false) }
  var link: TLink { TLink(fill: row, text: text, borderColor: line, borderWidth: 1, shadow: "none", shadowColor: nil, radius: 14, clipped: false, clipSize: 0, gap: 8) }
  var pay: TPay { TPay(fill: payBg, text: payText, borderColor: nil, borderWidth: 0, shadow: "none", shadowColor: nil, glow: nil) }
  var seal: TSeal { TSeal(fill: "#E66C1A", tick: "#FFFFFF", outline: nil) }       // fixed badge colour
  var sovereign: TSovereign { TSovereign(fill: "#23995A", outline: nil) }          // fixed sovereign mark
  var picture: TPicture { TPicture(shape: "circle", ring: false, outline: nil, glow: nil) }
  var fx: TFx { TFx(wobble: false, scanlines: nil, glow: nil) }
  var font: TFont { TFont(name: "inter") }
  var labels: String { "normal" }
  var icons: String { "colour" }
  var accent: String? { nil }
  var details: String? { nil }
}

private struct PGlyphShape: Decodable { let mode: String; let d: [String]?; let text: String?; let size: Double? }
private struct PGlyph: Decodable { let gradient: [String]; let shape: PGlyphShape?; let fg: String? }
private struct PRow: Decodable, Identifiable {
  let id: String; let kind: String; let label: String; let value: String; let verified: Bool; let glyph: PGlyph
}
private struct PDetail: Decodable, Identifiable { let label: String; let value: String; var id: String { label } }
// The pay sheet (PAY-BUTTON.md §5): "Pay <name>" + one row per method.
private struct PCoinIcon: Decodable { let d: [String]; let vb: Double; let color: String }
private struct PPayMethod: Decodable, Identifiable { let label: String; let value: String; let display: String; let link: String?; let icon: PCoinIcon?; var id: String { label + value } }
private struct PPayRow: Decodable, Identifiable {
  let id: String; let title: String; let subtitle: String?; let network: String?
  let value: String; let display: String; let link: String?; let note: String?; let methods: [PPayMethod]; let icon: PCoinIcon?
}
private struct PPay: Decodable { let title: String; let rows: [PPayRow] }
private struct Profile: Decodable {
  let handle: String; let local: String; let sovereign: Bool
  let verifiedOwn: Bool; let trustText: String; let note: String?
  let pay: PPay?; let verified: [PRow]; let other: [PRow]; let details: [PDetail]
}

// MARK: - Helpers

private extension Color {
  init(hexString: String) {
    let s = hexString.hasPrefix("#") ? String(hexString.dropFirst()) : hexString
    var n: UInt64 = 0
    Scanner(string: s).scanHexInt64(&n)
    let r, g, b, a: Double
    if s.count == 8 {
      r = Double((n >> 24) & 0xff) / 255; g = Double((n >> 16) & 0xff) / 255
      b = Double((n >> 8) & 0xff) / 255; a = Double(n & 0xff) / 255
    } else {
      r = Double((n >> 16) & 0xff) / 255; g = Double((n >> 8) & 0xff) / 255
      b = Double(n & 0xff) / 255; a = 1
    }
    self.init(.sRGB, red: r, green: g, blue: b, opacity: a)
  }
}

// Lighten (t > 0, toward white) or darken (t < 0, toward black) a hex colour by
// |t|. Used to derive the avatar's gradient from the theme background.
private func shade(_ hex: String, _ t: Double) -> Color {
  let s = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
  var n: UInt64 = 0
  Scanner(string: s).scanHexInt64(&n)
  let alpha = s.count == 8
  var r = Double((n >> (alpha ? 24 : 16)) & 0xff) / 255
  var g = Double((n >> (alpha ? 16 : 8)) & 0xff) / 255
  var b = Double((n >> (alpha ? 8 : 0)) & 0xff) / 255
  let target = t >= 0 ? 1.0 : 0.0, k = abs(t)
  r += (target - r) * k; g += (target - g) * k; b += (target - b) * k
  return Color(.sRGB, red: r, green: g, blue: b, opacity: 1)
}

private func sfSymbol(for kind: String) -> String {
  // Phase 1: SF Symbols keyed by record kind. Phase 2 swaps in bundled brand
  // glyphs (X / GitHub / Nostr …). Keep the mapping identical on Android.
  switch kind {
  case "btc", "lightning": return "bitcoinsign.circle.fill"
  case "website", "web": return "globe"
  case "x", "twitter": return "at"
  case "github": return "chevron.left.forwardslash.chevron.right"
  case "nostr": return "key.fill"
  case "email": return "envelope.fill"
  case "telegram": return "paperplane.fill"
  default: return "link"
  }
}

// Minimal SVG path parser (M/L/H/V/C/S/Q/T/Z, absolute + relative) building a
// Append an elliptical arc (SVG A/a) to `path` as cubic béziers (spec F.6).
private func appendSVGArc(_ path: inout Path, from p0: CGPoint, rx rxIn: CGFloat, ry ryIn: CGFloat, rotationDeg: CGFloat, largeArc: Bool, sweep: Bool, to p1: CGPoint) {
  if rxIn == 0 || ryIn == 0 || (p0.x == p1.x && p0.y == p1.y) { path.addLine(to: p1); return }
  var rx = abs(rxIn), ry = abs(ryIn)
  let phi = rotationDeg * .pi / 180, cosPhi = cos(phi), sinPhi = sin(phi)
  let dx = (p0.x - p1.x) / 2, dy = (p0.y - p1.y) / 2
  let x1p = cosPhi * dx + sinPhi * dy, y1p = -sinPhi * dx + cosPhi * dy
  let lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if lambda > 1 { let s = sqrt(lambda); rx *= s; ry *= s }
  var numer = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
  if numer < 0 { numer = 0 }
  let denom = rx * rx * y1p * y1p + ry * ry * x1p * x1p
  var co = denom == 0 ? 0 : sqrt(numer / denom)
  if largeArc == sweep { co = -co }
  let cxp = co * (rx * y1p / ry), cyp = co * (-ry * x1p / rx)
  let cx = cosPhi * cxp - sinPhi * cyp + (p0.x + p1.x) / 2
  let cy = sinPhi * cxp + cosPhi * cyp + (p0.y + p1.y) / 2
  func ang(_ ux: CGFloat, _ uy: CGFloat, _ vx: CGFloat, _ vy: CGFloat) -> CGFloat {
    let len = sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy))
    var a = len == 0 ? 0 : acos(max(-1, min(1, (ux * vx + uy * vy) / len)))
    if ux * vy - uy * vx < 0 { a = -a }
    return a
  }
  let theta1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  var dtheta = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if !sweep && dtheta > 0 { dtheta -= 2 * .pi }
  if sweep && dtheta < 0 { dtheta += 2 * .pi }
  let segs = max(1, Int(ceil(abs(dtheta) / (.pi / 2))))
  let delta = dtheta / CGFloat(segs)
  let t = 4.0 / 3.0 * tan(delta / 4)
  var a = theta1
  for _ in 0..<segs {
    let cosA = cos(a), sinA = sin(a), cosB = cos(a + delta), sinB = sin(a + delta)
    func map(_ ex: CGFloat, _ ey: CGFloat) -> CGPoint {
      CGPoint(x: cosPhi * (rx * ex) - sinPhi * (ry * ey) + cx, y: sinPhi * (rx * ex) + cosPhi * (ry * ey) + cy)
    }
    func deriv(_ s: CGFloat, _ c: CGFloat) -> CGPoint { // d/da of the ellipse point
      CGPoint(x: cosPhi * (rx * -s) - sinPhi * (ry * c), y: sinPhi * (rx * -s) + cosPhi * (ry * c))
    }
    let e1 = map(cosB, sinB), d0 = deriv(sinA, cosA), d1 = deriv(sinB, cosB), e0 = map(cosA, sinA)
    path.addCurve(to: e1, control1: CGPoint(x: e0.x + t * d0.x, y: e0.y + t * d0.y), control2: CGPoint(x: e1.x - t * d1.x, y: e1.y - t * d1.y))
    a += delta
  }
}

// Path in the 0–24 viewBox. Supports arcs (A/a) via appendSVGArc.
private func appendSVG(_ d: String, to path: inout Path) {
  let chars = Array(d)
  var idx = 0
  var cur = CGPoint.zero
  var startPt = CGPoint.zero
  var lastCtrl: CGPoint?
  var cmd: Character = " "

  func skipSep() {
    while idx < chars.count, " ,\n\t\r".contains(chars[idx]) { idx += 1 }
  }
  func peekNum() -> Bool {
    skipSep()
    guard idx < chars.count else { return false }
    let c = chars[idx]
    return c.isNumber || c == "-" || c == "+" || c == "."
  }
  func num() -> CGFloat {
    skipSep()
    var s = ""
    if idx < chars.count, chars[idx] == "-" || chars[idx] == "+" { s.append(chars[idx]); idx += 1 }
    var dot = false
    while idx < chars.count {
      let c = chars[idx]
      if c.isNumber { s.append(c); idx += 1 }
      else if c == "." { if dot { break }; dot = true; s.append(c); idx += 1 }
      else if c == "e" || c == "E" {
        s.append(c); idx += 1
        if idx < chars.count, chars[idx] == "-" || chars[idx] == "+" { s.append(chars[idx]); idx += 1 }
      } else { break }
    }
    return CGFloat(Double(s) ?? 0)
  }
  func pt(_ rel: Bool) -> CGPoint {
    let x = num(); let y = num()
    return rel ? CGPoint(x: cur.x + x, y: cur.y + y) : CGPoint(x: x, y: y)
  }
  // Arc flags are single 0/1 digits that may abut the next number ("0 0 1" or
  // "001"), so read exactly one char rather than a full number.
  func flag() -> Bool {
    skipSep()
    if idx < chars.count, chars[idx] == "0" || chars[idx] == "1" {
      let b = chars[idx] == "1"; idx += 1; return b
    }
    return num() != 0
  }

  while idx < chars.count {
    skipSep()
    guard idx < chars.count else { break }
    if chars[idx].isLetter { cmd = chars[idx]; idx += 1 }
    let rel = cmd.isLowercase
    switch Character(cmd.lowercased()) {
    case "m":
      let p = pt(rel); cur = p; startPt = p; path.move(to: p); lastCtrl = nil
      while peekNum() { let q = pt(rel); path.addLine(to: q); cur = q }
    case "l":
      repeat { let p = pt(rel); path.addLine(to: p); cur = p } while peekNum(); lastCtrl = nil
    case "h":
      repeat { let x = num(); let p = CGPoint(x: rel ? cur.x + x : x, y: cur.y); path.addLine(to: p); cur = p } while peekNum(); lastCtrl = nil
    case "v":
      repeat { let y = num(); let p = CGPoint(x: cur.x, y: rel ? cur.y + y : y); path.addLine(to: p); cur = p } while peekNum(); lastCtrl = nil
    case "c":
      repeat { let c1 = pt(rel); let c2 = pt(rel); let e = pt(rel); path.addCurve(to: e, control1: c1, control2: c2); cur = e; lastCtrl = c2 } while peekNum()
    case "s":
      repeat {
        let c1 = lastCtrl.map { CGPoint(x: 2 * cur.x - $0.x, y: 2 * cur.y - $0.y) } ?? cur
        let c2 = pt(rel); let e = pt(rel); path.addCurve(to: e, control1: c1, control2: c2); cur = e; lastCtrl = c2
      } while peekNum()
    case "q":
      repeat { let c1 = pt(rel); let e = pt(rel); path.addQuadCurve(to: e, control: c1); cur = e; lastCtrl = c1 } while peekNum()
    case "t":
      repeat {
        let c1 = lastCtrl.map { CGPoint(x: 2 * cur.x - $0.x, y: 2 * cur.y - $0.y) } ?? cur
        let e = pt(rel); path.addQuadCurve(to: e, control: c1); cur = e; lastCtrl = c1
      } while peekNum()
    case "a":
      repeat {
        let rx = num(); let ry = num(); let rot = num()
        let large = flag(); let sweep = flag(); let e = pt(rel)
        appendSVGArc(&path, from: cur, rx: rx, ry: ry, rotationDeg: rot, largeArc: large, sweep: sweep, to: e)
        cur = e; lastCtrl = nil
      } while peekNum()
    case "z":
      path.closeSubpath(); cur = startPt; lastCtrl = nil
    default:
      idx += 1 // unsupported command token — skip to avoid a loop
    }
  }
}

private struct SVGGlyph: Shape {
  let commands: [String]
  func path(in rect: CGRect) -> Path {
    var p = Path()
    for d in commands { appendSVG(d, to: &p) }
    let scale = min(rect.width, rect.height) / 24.0
    return p.applying(CGAffineTransform(scaleX: scale, y: scale))
  }
}

// The keyname mark (the @-with-cursor glyph used on the Keynames tab), as two
// stroked subpaths in a 48-unit viewBox (origin -2,-3, so centre ≈ 22,21).
// Stroked, not filled — matches the tab icon's line weight.
private struct KeynameGlyph: Shape {
  private static let ring = "M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z"
  private static let stem = "M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067"
  func path(in rect: CGRect) -> Path {
    var p = Path()
    appendSVG(KeynameGlyph.ring, to: &p)
    appendSVG(KeynameGlyph.stem, to: &p)
    let s = min(rect.width, rect.height) / 48.0
    let tf = CGAffineTransform(a: s, b: 0, c: 0, d: s, tx: rect.midX - 22 * s, ty: rect.midY - 21 * s)
    return p.applying(tf)
  }
}

// A rectangle with its four corners cut at 45° (the "clipped" link shape, as on
// the web's amber/terminal cards).
private struct ClippedRect: Shape {
  var cut: CGFloat
  func path(in r: CGRect) -> Path {
    let c = min(cut, min(r.width, r.height) / 2)
    var p = Path()
    p.move(to: CGPoint(x: r.minX + c, y: r.minY))
    p.addLine(to: CGPoint(x: r.maxX - c, y: r.minY))
    p.addLine(to: CGPoint(x: r.maxX, y: r.minY + c))
    p.addLine(to: CGPoint(x: r.maxX, y: r.maxY - c))
    p.addLine(to: CGPoint(x: r.maxX - c, y: r.maxY))
    p.addLine(to: CGPoint(x: r.minX + c, y: r.maxY))
    p.addLine(to: CGPoint(x: r.minX, y: r.maxY - c))
    p.addLine(to: CGPoint(x: r.minX, y: r.minY + c))
    p.closeSubpath()
    return p
  }
}

// The Terminal theme's hand-drawn, gently wobbling outline: a rounded rect whose
// four corner radii oscillate over time, stroked with the accent. Matches the
// web's .nacho-wobble-outline. Drawn in a Canvas for cheap per-frame redraws.
private struct WobbleOutline: View {
  let color: Color
  let lineWidth: CGFloat
  var body: some View {
    TimelineView(.animation) { timeline in
      let t = timeline.date.timeIntervalSinceReferenceDate
      Canvas { ctx, size in
        let inset = lineWidth + 1
        let w = size.width - inset * 2, h = size.height - inset * 2
        let r: CGFloat = 10
        // Twelve anchors around the rounded rect; each jitters on its own phase
        // so the whole outline looks hand-drawn and alive (matches the web).
        func jx(_ i: Int) -> CGFloat { 2.0 * CGFloat(sin(t * 3.0 + Double(i) * 1.9)) }
        func jy(_ i: Int) -> CGFloat { 2.0 * CGFloat(cos(t * 2.6 + Double(i) * 2.3)) }
        func p(_ i: Int, _ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: inset + x + jx(i), y: inset + y + jy(i)) }
        let path = Path { pp in
          pp.move(to: p(0, r, 0))
          pp.addLine(to: p(1, w / 2, 0))
          pp.addLine(to: p(2, w - r, 0))
          pp.addQuadCurve(to: p(3, w, r), control: CGPoint(x: inset + w, y: inset))
          pp.addLine(to: p(4, w, h / 2))
          pp.addLine(to: p(5, w, h - r))
          pp.addQuadCurve(to: p(6, w - r, h), control: CGPoint(x: inset + w, y: inset + h))
          pp.addLine(to: p(7, w / 2, h))
          pp.addLine(to: p(8, r, h))
          pp.addQuadCurve(to: p(9, 0, h - r), control: CGPoint(x: inset, y: inset + h))
          pp.addLine(to: p(10, 0, h / 2))
          pp.addLine(to: p(11, 0, r))
          pp.addQuadCurve(to: p(0, r, 0), control: CGPoint(x: inset, y: inset))
          pp.closeSubpath()
        }
        ctx.stroke(path, with: .color(color), lineWidth: lineWidth)
      }
    }
  }
}

// MARK: - Observable model fed by the native view

final class ThemedProfileModel: ObservableObject {
  @Published fileprivate var theme: Theme?
  @Published fileprivate var profile: Profile?
  // The raw theme JSON — used only to drive a SwiftUI animation when the theme
  // changes, so colour / style edits crossfade instead of snapping (preview).
  @Published fileprivate var themeToken: String = ""
  @Published var immersive: Bool = false
  @Published var hideHeader: Bool = false
  // The native List can't read the RN screen's safe area, so JS passes the
  // content insets (nav bar / tab bar) and we apply them as content margins.
  @Published var topInset: CGFloat = 0
  @Published var bottomInset: CGFloat = 0

  func setTheme(_ json: String) {
    theme = (try? JSONDecoder().decode(Theme.self, from: Data(json.utf8)))
    themeToken = json
  }
  func setProfile(_ json: String) {
    let decoded = try? JSONDecoder().decode(Profile.self, from: Data(json.utf8))
    // The first profile just appears; later updates (a record's cross-verify
    // landing, which moves it into "Verified accounts") glide instead of snapping.
    if profile == nil {
      profile = decoded
    } else {
      withAnimation(.spring(response: 0.42, dampingFraction: 0.86)) { profile = decoded }
    }
  }
}

// MARK: - SwiftUI

struct ThemedProfileRoot: View {
  @ObservedObject var model: ThemedProfileModel
  var onAction: (String, String?) -> Void
  // The verified row currently expanded to its Visit page / View proof actions.
  @State private var expandedId: String?
  // The pay sheet (PAY-BUTTON.md) presentation.
  @State private var payOpen = false

  var body: some View {
    if let t = model.theme, let p = model.profile {
      content(t, p, topInset: model.topInset, bottomInset: model.bottomInset)
        // Crossfade colour/style changes when edited — snappy so rapid taps don't
        // feel laggy or queue up.
        .animation(.easeOut(duration: 0.14), value: model.themeToken)
        .sheet(isPresented: $payOpen) {
          if let pay = p.pay {
            PaySheetView(pay: pay, dark: t.dark) { action, value in onAction(action, value) }
          }
        }
    } else {
      Color.clear
    }
  }

  // Always the system font — themes restyle colours only, not typography, so the
  // view stays a faithful match of the default profile.
  private func face(_ t: Theme, _ size: CGFloat = 16) -> Font {
    .system(size: size)
  }

  @ViewBuilder
  private func content(_ t: Theme, _ p: Profile, topInset: CGFloat, bottomInset: CGFloat) -> some View {
    let textColor = Color(hexString: t.text)
    let muted = Color(hexString: t.secondary)
    // The profile header attaches to whichever section renders first — exactly
    // like the default native profile.
    let first = p.pay != nil ? "pay" : !p.verified.isEmpty ? "verified" : !p.other.isEmpty ? "other" : "details"

    // ONE layout — the Default grouped list — recoloured by the tint. The six old
    // themed families are gone. Over it, the header wash: an elliptical gradient
    // fading from the wash colour into the page (flat in Default, where they match).
    ZStack(alignment: .top) {
      Color(hexString: t.page).ignoresSafeArea()
      EllipticalGradient(
        colors: [Color(hexString: t.wash), Color(hexString: t.page)],
        center: .init(x: 0.5, y: -0.12), startRadiusFraction: 0, endRadiusFraction: 0.85
      )
      .frame(maxWidth: .infinity)
      .frame(height: 420)
      .ignoresSafeArea(edges: .top)
      defaultList(t, p, textColor: textColor, muted: muted, first: first, topInset: topInset, bottomInset: bottomInset)
    }
  }

  @ViewBuilder
  private func defaultList(_ t: Theme, _ p: Profile, textColor: Color, muted: Color, first: String, topInset: CGFloat, bottomInset: CGFloat) -> some View {
    List {
      if let pay = p.pay {
        Section {
          payRow(pay, t: t, textColor: textColor, muted: muted)
        } header: {
          if first == "pay" { headerView(t, p) }
        }
      }
      if !p.verified.isEmpty {
        Section {
          ForEach(p.verified) { rowView($0, t: t, textColor: textColor, muted: muted) }
        } header: { headerOrTitle(first == "verified", "Verified accounts", t, p, muted) }
      }
      if !p.other.isEmpty {
        Section {
          ForEach(p.other) { rowView($0, t: t, textColor: textColor, muted: muted) }
        } header: { headerOrTitle(first == "other", "Records", t, p, muted) }
      }
      if !p.details.isEmpty {
        Section {
          ForEach(p.details) { detailRow($0, t: t, textColor: textColor, muted: muted) }
        } header: { headerOrTitle(first == "details", "Details", t, p, muted) }
      }
    }
    .listStyle(.insetGrouped)
    .scrollContentBackground(.hidden)
    // Inset from the screen EDGE by the exact values JS passes. The hosting
    // controller (EdgeHost) zeroes the inherited safe area so this is the only
    // inset — deterministic across stacks. Content scrolls under the glass.
    .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: topInset) }
    .safeAreaInset(edge: .bottom, spacing: 0) { Color.clear.frame(height: bottomInset) }
  }

  // MARK: - Themed (custom) layout — styled cards

  @ViewBuilder
  private func themedScroll(_ t: Theme, _ p: Profile, textColor: Color, muted: Color, topInset: CGFloat, bottomInset: CGFloat) -> some View {
    let gap = CGFloat(t.link.gap)
    ScrollView(showsIndicators: false) {
      VStack(alignment: .leading, spacing: 0) {
        Color.clear.frame(height: topInset)
        headerView(t, p).frame(maxWidth: .infinity)

        if let pay = p.pay {
          payCard(pay, t: t).padding(.top, 20)
        }
        themedSection("Verified accounts", rows: p.verified, t: t, gap: gap, show: !p.verified.isEmpty)
        themedSection("Records", rows: p.other, t: t, gap: gap, show: !p.other.isEmpty)
        if !p.details.isEmpty {
          sectionTitle("Details", t, muted).padding(.top, 26).padding(.bottom, 10)
          VStack(spacing: gap) {
            ForEach(p.details) { d in
              styledCard(t) { detailCardContent(d, t: t) }
            }
          }
        }
        Color.clear.frame(height: bottomInset + 8)
      }
      .padding(.horizontal, 18)
    }
  }

  @ViewBuilder
  private func themedSection(_ title: String, rows: [PRow], t: Theme, gap: CGFloat, show: Bool) -> some View {
    if show {
      let muted = Color(hexString: t.text).opacity(0.62)
      VStack(alignment: .leading, spacing: 0) {
        sectionTitle(title, t, muted).padding(.top, 26).padding(.bottom, 10)
        VStack(spacing: gap) {
          ForEach(rows) { r in
            styledCard(t) {
              VStack(alignment: .leading, spacing: 0) {
                Button(action: { tapRow(r) }) {
                  rowCardContent(r, t: t).contentShape(Rectangle())
                }.buttonStyle(.plain)
                if r.verified && expandedId == r.id {
                  expandedActions(r, t: t)
                }
              }
            }
          }
        }
      }
    }
  }

  // A verified row expands to its actions on tap; others just open.
  private func tapRow(_ row: PRow) {
    if row.verified {
      withAnimation(.spring(response: 0.3, dampingFraction: 0.82)) {
        expandedId = (expandedId == row.id) ? nil : row.id
      }
    } else {
      onAction("open", row.id)
    }
  }

  // Visit page / View proof — shown inline under an expanded verified row.
  private func expandedActions(_ row: PRow, t: Theme) -> some View {
    let c = Color(hexString: t.link.text)
    return HStack(spacing: 10) {
      actionPill("Visit page", "arrow.up.forward", c, t) { onAction("open", row.id) }
      actionPill("View proof", "checkmark.seal.fill", c, t) { onAction("proof", row.id) }
    }
    .padding(.top, 12)
  }

  private func actionPill(_ label: String, _ icon: String, _ color: Color, _ t: Theme, _ action: @escaping () -> Void) -> some View {
    Button(action: action) {
      HStack(spacing: 6) {
        Image(systemName: icon).font(.system(size: 13))
        Text(label).font(face(t, 14).weight(.semibold))
      }
      .foregroundColor(color)
      .padding(.vertical, 9)
      .frame(maxWidth: .infinity)
      .background(color.opacity(0.12))
      .clipShape(Capsule())
      .contentShape(Capsule())
    }.buttonStyle(.plain)
  }

  // The row content (glyph + label + value + seal) on a themed card. Uses
  // link.text so it stays legible on the card fill. For verified rows the seal is
  // a plain indicator + a chevron that hints it expands (actions below).
  private func rowCardContent(_ row: PRow, t: Theme) -> some View {
    let linkText = Color(hexString: t.link.text)
    return HStack(spacing: 12) {
      glyph(row.glyph, kind: row.kind)
      Text(t.labels == "upper" ? row.label.uppercased() : t.labels == "lower" ? row.label.lowercased() : row.label)
        .font(face(t).weight(.medium)).foregroundColor(linkText)
      Spacer()
      Text(row.value).font(face(t)).foregroundColor(linkText.opacity(0.7)).lineLimit(1)
      if row.verified {
        seal(fill: t.seal.fill, outline: t.seal.outline, size: 20).padding(.leading, 8)
        Image(systemName: expandedId == row.id ? "chevron.up" : "chevron.down")
          .font(.system(size: 12, weight: .semibold)).foregroundColor(linkText.opacity(0.5))
      }
    }
  }

  private func detailCardContent(_ d: PDetail, t: Theme) -> some View {
    let linkText = Color(hexString: t.link.text)
    return HStack {
      Text(d.label).font(face(t)).foregroundColor(linkText)
      Spacer()
      Text(d.value).font(face(t)).foregroundColor(linkText.opacity(0.62)).lineLimit(1)
    }
  }

  private func payCard(_ pay: PPay, t: Theme) -> some View {
    let payText = Color(hexString: t.pay.text)
    return Button(action: { payOpen = true }) {
      styledCard(fill: t.pay.fill, borderColor: t.pay.borderColor, borderWidth: t.pay.borderWidth,
                 shadow: t.pay.shadow, shadowColor: t.pay.shadowColor, radius: t.link.radius,
                 clipped: t.link.clipped, clipSize: t.link.clipSize, wobble: t.fx.wobble, text: t.text) {
        HStack(spacing: 12) {
          VStack(alignment: .leading, spacing: 2) {
            Text(pay.title).font(face(t, 17)).foregroundColor(payText)
            Text("Choose how to pay").font(face(t, 13)).foregroundColor(payText.opacity(0.7))
          }
          Spacer()
          Image(systemName: "chevron.up").font(.system(size: 14)).foregroundColor(payText.opacity(0.7))
        }
      }
    }.buttonStyle(.plain)
  }

  // A themed record card using the LINK tokens.
  private func styledCard<V: View>(_ t: Theme, @ViewBuilder content: () -> V) -> some View {
    styledCard(fill: t.link.fill, borderColor: t.link.borderColor, borderWidth: t.link.borderWidth,
               shadow: t.link.shadow, shadowColor: t.link.shadowColor, radius: t.link.radius,
               clipped: t.link.clipped, clipSize: t.link.clipSize, wobble: t.fx.wobble, text: t.text,
               content: content)
  }

  // The card renderer: fill + border (or animated wobble outline) + shape
  // (rounded or clipped corners) + shadow (soft drop / hard offset).
  private func styledCard<V: View>(fill: String?, borderColor: String?, borderWidth: Double, shadow: String, shadowColor: String?, radius: Double, clipped: Bool, clipSize: Double, wobble: Bool, text: String, @ViewBuilder content: () -> V) -> some View {
    let shape: AnyShape = clipped
      ? AnyShape(ClippedRect(cut: CGFloat(clipSize)))
      : AnyShape(RoundedRectangle(cornerRadius: CGFloat(radius), style: .continuous))
    let base = content()
      .padding(.horizontal, 14)
      .padding(.vertical, 13)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(fill.map { Color(hexString: $0) } ?? Color.clear)
      .clipShape(shape)
      .overlay(
        Group {
          if wobble {
            WobbleOutline(color: Color(hexString: borderColor ?? text), lineWidth: CGFloat(max(borderWidth, 2)))
          } else if let bc = borderColor, borderWidth > 0 {
            shape.stroke(Color(hexString: bc), lineWidth: CGFloat(borderWidth))
          }
        }
        // The border/wobble is decorative — it must NOT swallow taps, or the row's
        // button (expand) never fires.
        .allowsHitTesting(false)
      )
    return Group {
      if shadow == "hard" {
        base.shadow(color: Color(hexString: shadowColor ?? text), radius: 0, x: 4, y: 4)
      } else if shadow == "soft" {
        base.shadow(color: Color.black.opacity(0.18), radius: 8, x: 0, y: 4)
      } else {
        base
      }
    }
  }

  @ViewBuilder
  private func headerOrTitle(_ isFirst: Bool, _ title: String, _ t: Theme, _ p: Profile, _ muted: Color) -> some View {
    if isFirst { headerView(t, p) } else { sectionTitle(title, t, muted) }
  }

  private func payRow(_ pay: PPay, t: Theme, textColor: Color, muted: Color) -> some View {
    // The Pay button is its own CTA with its own fill (t.pay.fill), so its text
    // must use t.pay.text — the colour resolve() made readable ON the pay fill —
    // not the page text, or e.g. a white pay fill + white page text collapses
    // into an unreadable blob.
    let payText = Color(hexString: t.pay.text)
    return Button(action: { payOpen = true }) {
      HStack(spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          Text(pay.title).font(face(t, 17)).foregroundColor(payText)
          Text("Choose how to pay").font(face(t, 13)).foregroundColor(payText.opacity(0.7))
        }
        Spacer()
        Image(systemName: "chevron.up").font(.system(size: 14)).foregroundColor(payText.opacity(0.7))
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .listRowBackground(t.pay.fill.map { Color(hexString: $0) } ?? Color.clear)
  }

  private func detailRow(_ d: PDetail, t: Theme, textColor: Color, muted: Color) -> some View {
    // Sits on the link fill like rowView, so use link.text for legibility.
    let linkText = Color(hexString: t.link.text)
    return Button(action: { onAction("detail", d.label) }) {
      HStack {
        Text(d.label).font(face(t)).foregroundColor(linkText)
        Spacer()
        Text(d.value).font(face(t)).foregroundColor(linkText.opacity(0.62)).lineLimit(1)
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .listRowBackground(rowFill(t))
  }

  @ViewBuilder
  private func background(_ t: Theme) -> some View {
    if t.background.radial {
      RadialGradient(colors: [Color(hexString: "#221405"), Color(hexString: "#130A03"), Color(hexString: "#090501")],
                     center: .init(x: 0.5, y: 0.36), startRadius: 0, endRadius: 600)
    } else if let g = t.background.gradient {
      LinearGradient(colors: [Color(hexString: g.from), Color(hexString: g.to)], startPoint: .top, endPoint: .bottom)
    } else {
      Color(hexString: t.background.color)
    }
  }

  private func sectionTitle(_ title: String, _ t: Theme, _ muted: Color) -> some View {
    Text(title)
      .font(face(t, 13).weight(.semibold))
      .foregroundColor(muted)
      .textCase(nil)
  }

  private func rowFill(_ t: Theme) -> Color {
    if let f = t.link.fill { return Color(hexString: f) }
    return Color.white.opacity(t.dark ? 0.06 : 0.9)
  }

  // The centred profile header (avatar / name / sovereign line / trust line) —
  // matches the default native profile, themed. Sits as the first section's
  // header, so the spacing is the native grouped-list spacing.
  private func headerView(_ t: Theme, _ p: Profile) -> some View {
    let textColor = Color(hexString: t.text)
    let trustGreen = Color(hexString: t.sovereign.fill)
    // Avatar: the deterministic keyname seal (avatar-v1), rendered natively via
    // Core Graphics so it matches the React Native and web avatars for the same
    // name byte-for-byte (see KeynameAvatar.swift / SPEC). The seal shape is used
    // on every theme — the theme's picture shape no longer clips it.
    return VStack(spacing: 8) {
      // Only the AVATAR is hidden (space kept) while the resolve loader lands its
      // identical seal into this exact spot; the host clears hideHeader once it's
      // down. The NAME is not hidden — like web, it reveals in place with the rest
      // of the content while the loader's name fades out, rather than riding down.
      KeynameAvatarView(name: p.handle, size: 76).opacity(model.hideHeader ? 0 : 1)
      Text(p.handle).font(face(t, 22).weight(.bold)).foregroundColor(textColor)
      if p.sovereign {
        HStack(spacing: 6) {
          seal(fill: t.sovereign.fill, outline: t.sovereign.outline, size: 18)
          Text("Sovereign").font(face(t, 13)).foregroundColor(textColor)
        }
      }
      HStack(spacing: 6) {
        Image(systemName: p.verifiedOwn ? "iphone.badge.checkmark" : "checkmark.shield")
          .font(.system(size: 13))
          .foregroundColor(p.verifiedOwn ? trustGreen : textColor.opacity(0.6))
        Text(p.trustText).font(face(t, 13)).foregroundColor(p.verifiedOwn ? textColor : textColor.opacity(0.6))
      }
      if let note = p.note {
        Text(note).font(face(t)).foregroundColor(textColor.opacity(0.7)).multilineTextAlignment(.center).padding(.top, 2)
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.top, 8)
    .padding(.bottom, 14)
    .textCase(nil)
  }

  private func rowView(_ row: PRow, t: Theme, textColor: Color, muted: Color) -> some View {
    // The row sits on the link fill (rowFill), so its label/value must use
    // link.text — the colour resolve() computed to be readable ON that fill — not
    // the page text colour, or a fill near the page text turns the row into one
    // unreadable blob. (For outline rows link.text == the page text.)
    let linkText = Color(hexString: t.link.text)
    return VStack(alignment: .leading, spacing: 0) {
      rowButton(action: { tapRow(row) }) {
        HStack(spacing: 12) {
          glyph(row.glyph, kind: row.kind)
          Text(t.labels == "upper" ? row.label.uppercased() : t.labels == "lower" ? row.label.lowercased() : row.label)
            .font(face(t).weight(.medium)).foregroundColor(linkText)
          Spacer()
          Text(row.value).font(face(t)).foregroundColor(linkText.opacity(0.7)).lineLimit(1)
          if row.verified {
            seal(fill: t.seal.fill, outline: t.seal.outline, size: 20).padding(.leading, 8)
            Image(systemName: expandedId == row.id ? "chevron.up" : "chevron.down")
              .font(.system(size: 12, weight: .semibold)).foregroundColor(linkText.opacity(0.5))
          }
        }
      }
      if row.verified && expandedId == row.id {
        expandedActions(row, t: t)
      }
    }
    .listRowBackground(rowFill(t))
    .listRowSeparator(.hidden)
  }

  private func rowButton<Content: View>(action: @escaping () -> Void, @ViewBuilder content: () -> Content) -> some View {
    Button(action: action) { content().contentShape(Rectangle()) }.buttonStyle(.plain)
  }

  // Record glyph: the record's gradient squircle + the real brand logo (parsed
  // SVG path or letter), or an SF Symbol fallback for kinds not in the map.
  private func glyph(_ g: PGlyph, kind: String) -> some View {
    let colors = g.gradient.map { Color(hexString: $0) }
    let grad = LinearGradient(
      colors: colors.count >= 2 ? colors : [Color(hexString: "#6B6B75"), Color(hexString: "#6B6B75")],
      startPoint: .bottomLeading, endPoint: .topTrailing)
    // Icon tinting sets `fg` (the page colour) so the logo flips with the chip;
    // otherwise the logo is white over the brand gradient.
    let fg = g.fg.map { Color(hexString: $0) } ?? .white
    return RoundedRectangle(cornerRadius: 8, style: .continuous)
      .fill(grad)
      .frame(width: 30, height: 30)
      .overlay(glyphInner(g.shape, kind: kind, fg: fg))
  }

  @ViewBuilder
  private func glyphInner(_ shape: PGlyphShape?, kind: String, fg: Color) -> some View {
    if let s = shape, s.mode == "text", let txt = s.text {
      Text(txt).font(.system(size: CGFloat(s.size ?? 16), weight: .bold)).foregroundColor(fg)
    } else if let s = shape, s.mode == "fill", let d = s.d {
      SVGGlyph(commands: d).fill(fg).frame(width: 18, height: 18)
    } else {
      Image(systemName: sfSymbol(for: kind)).font(.system(size: 15)).foregroundColor(fg)
    }
  }

  // SF-symbol squircle for the Pay row (btc) and anywhere without a glyph spec.
  private func glyphSF(_ kind: String) -> some View {
    RoundedRectangle(cornerRadius: 8, style: .continuous)
      .fill(brandColor(kind))
      .frame(width: 30, height: 30)
      .overlay(Image(systemName: sfSymbol(for: kind)).font(.system(size: 15)).foregroundColor(.white))
  }

  private func brandColor(_ kind: String) -> Color {
    switch kind {
    case "btc", "lightning": return Color(hexString: "#E08A2E")
    case "x", "twitter": return Color(hexString: "#111111")
    case "github": return Color(hexString: "#181717")
    case "nostr": return Color(hexString: "#8E30EB")
    case "website", "web": return Color(hexString: "#2D7FF9")
    default: return Color(hexString: "#6B6B75")
    }
  }

  private func seal(fill: String, outline: String?, size: CGFloat) -> some View {
    Image(systemName: "checkmark.seal.fill")
      .font(.system(size: size))
      .foregroundColor(Color(hexString: fill))
  }
}

// MARK: - Pay sheet (PAY-BUTTON.md §5)

private struct PaySheetView: View {
  let pay: PPay
  let dark: Bool
  var onAction: (String, String?) -> Void // ("open", link); copy is handled natively
  @Environment(\.dismiss) private var dismiss
  @State private var qrFor: String?
  @State private var expanded: String?
  @State private var copied: String?

  var body: some View {
    NavigationStack {
      List {
        ForEach(pay.rows) { row in
          Section {
            rowView(row)
            if expanded == row.id {
              ForEach(row.methods) { m in methodView(row, m) }
            }
            if qrFor == row.id, let data = row.link ?? (row.value.isEmpty ? nil : row.value) {
              qrBlock(data)
            }
          } footer: {
            if let note = row.note { Text(note).font(.footnote) }
          }
        }
      }
      .listStyle(.insetGrouped)
      .navigationTitle(pay.title)
      .navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
    }
    .presentationDetents([.medium, .large])
  }

  // One payment row: label + network, the address, and Open / Copy / QR.
  @ViewBuilder
  private func rowView(_ row: PPayRow) -> some View {
    let isFamily = !row.methods.isEmpty
    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .center, spacing: 12) {
        payGlyph(row.icon, size: 30)
        VStack(alignment: .leading, spacing: 2) {
          Text(row.title).font(.system(size: 16, weight: .semibold))
          if let sub = row.subtitle ?? row.network {
            Text(sub).font(.system(size: 13)).foregroundColor(.secondary)
          }
        }
        Spacer()
        if isFamily {
          Button { withAnimation { expanded = expanded == row.id ? nil : row.id } } label: {
            Image(systemName: expanded == row.id ? "chevron.up" : "chevron.down").foregroundColor(.secondary)
          }.buttonStyle(.plain)
        }
      }
      if !isFamily {
        Text(row.display).font(.system(size: 14, design: .monospaced)).foregroundColor(.secondary).lineLimit(1)
      }
      HStack(spacing: 8) {
        if let link = row.link {
          action("Open wallet", "arrow.up.forward", filled: true) { onAction("openurl", link) }
        }
        action(copied == row.id ? "Copied" : "Copy", "doc.on.doc") { copy(row.value, row.id) }
        action("QR", "qrcode") { withAnimation { qrFor = qrFor == row.id ? nil : row.id } }
      }
    }
    .padding(.vertical, 4)
  }

  private func methodView(_ row: PPayRow, _ m: PPayMethod) -> some View {
    // QR goes in the layout flow (not an overlay) so the row grows to fit it.
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 10) {
        payGlyph(m.icon, size: 24)
        VStack(alignment: .leading, spacing: 2) {
          Text(m.label).font(.system(size: 14, weight: .medium)).foregroundColor(.primary)
          Text(m.display).font(.system(size: 12, design: .monospaced)).foregroundColor(.secondary).lineLimit(1)
        }
        Spacer()
        Button { copy(m.value, m.id) } label: { Image(systemName: copied == m.id ? "checkmark" : "doc.on.doc").font(.system(size: 15)) }.buttonStyle(.plain)
        Button { withAnimation { qrFor = qrFor == m.id ? nil : m.id } } label: { Image(systemName: "qrcode").font(.system(size: 15)) }.buttonStyle(.plain)
      }
      if qrFor == m.id { qrBlock(m.link ?? m.value) }
    }
  }

  // The coin's brand glyph, white on its brand-coloured squircle. A coin with no
  // mark (silent payments, liquid) shows a neutral squircle.
  @ViewBuilder
  private func payGlyph(_ icon: PCoinIcon?, size: CGFloat) -> some View {
    RoundedRectangle(cornerRadius: size * 0.27, style: .continuous)
      .fill(Color(hexString: icon?.color ?? "#8A857E"))
      .frame(width: size, height: size)
      .overlay {
        if let icon {
          SVGGlyph(commands: icon.d)
            .fill(.white, style: FillStyle(eoFill: true))
            .frame(width: size * 0.62, height: size * 0.62)
        }
      }
  }

  private func qrBlock(_ data: String) -> some View {
    HStack { Spacer(); qrImage(data); Spacer() }.padding(.vertical, 8)
  }

  private func qrImage(_ string: String) -> some View {
    let ctx = CIContext()
    let filter = CIFilter.qrCodeGenerator()
    filter.message = Data(string.utf8)
    if let out = filter.outputImage?.transformed(by: CGAffineTransform(scaleX: 7, y: 7)),
       let cg = ctx.createCGImage(out, from: out.extent) {
      return AnyView(Image(decorative: cg, scale: 1).interpolation(.none).resizable().frame(width: 180, height: 180))
    }
    return AnyView(Color.clear.frame(width: 180, height: 180))
  }

  private func action(_ label: String, _ icon: String, filled: Bool = false, _ run: @escaping () -> Void) -> some View {
    Button(action: run) {
      HStack(spacing: 5) {
        Image(systemName: icon).font(.system(size: 12, weight: .semibold))
        Text(label).font(.system(size: 13, weight: .semibold))
      }
      .padding(.horizontal, 12).padding(.vertical, 7)
      // Filled = white on accent; others = readable primary on a system fill.
      .foregroundColor(filled ? .white : .primary)
      .background(filled ? AnyShapeStyle(Color.accentColor) : AnyShapeStyle(.quaternary))
      .clipShape(Capsule())
    }.buttonStyle(.plain)
  }

  private func copy(_ value: String, _ id: String) {
    UIPasteboard.general.string = value
    copied = id
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) { if copied == id { copied = nil } }
  }
}

// MARK: - Expo view host

// Hosting controller that cancels the safe area it inherits from whatever stack
// it's embedded in (Preview, Recents large-title, Search…). With the inherited
// insets zeroed, the SwiftUI `safeAreaInset` the content uses measures from the
// screen edge — so the avatar sits at the same place in every context.
private class EdgeHost<Content: View>: UIHostingController<Content> {
  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    let inheritedTop = view.safeAreaInsets.top - additionalSafeAreaInsets.top
    let inheritedBottom = view.safeAreaInsets.bottom - additionalSafeAreaInsets.bottom
    let target = UIEdgeInsets(top: -inheritedTop, left: 0, bottom: -inheritedBottom, right: 0)
    if additionalSafeAreaInsets != target { additionalSafeAreaInsets = target }
  }
}

class ThemedProfileView: ExpoView {
  private let onAction = EventDispatcher()
  private let model = ThemedProfileModel()
  private var host: UIHostingController<ThemedProfileRoot>?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    let root = ThemedProfileRoot(model: model) { [weak self] type, id in
      self?.onAction(["type": type, "id": id as Any])
    }
    let hc = EdgeHost(rootView: root)
    hc.view.backgroundColor = .clear
    hc.view.translatesAutoresizingMaskIntoConstraints = false
    addSubview(hc.view)
    NSLayoutConstraint.activate([
      hc.view.topAnchor.constraint(equalTo: topAnchor),
      hc.view.bottomAnchor.constraint(equalTo: bottomAnchor),
      hc.view.leadingAnchor.constraint(equalTo: leadingAnchor),
      hc.view.trailingAnchor.constraint(equalTo: trailingAnchor),
    ])
    host = hc
  }

  func setTheme(_ json: String) { model.setTheme(json); if window != nil { applyChrome() } }
  func setProfile(_ json: String) { model.setProfile(json) }
  func setImmersive(_ value: Bool) { model.immersive = value }
  func setHideHeader(_ value: Bool) { model.hideHeader = value }
  func setTopInset(_ value: Double) { model.topInset = CGFloat(value) }
  func setBottomInset(_ value: Double) { model.bottomInset = CGFloat(value) }

  // The nav-bar glass (the back button) takes its light/dark look from the bar's
  // interface-style trait, not the content behind it — so a dark themed page
  // forces the bar to .dark. We hold a reference to the bar we changed and reset
  // THAT on leave: by the time the view detaches, findViewController() is already
  // nil, so a re-lookup would skip the reset and the dark trait would leak to
  // other screens (e.g. the tab bar on Appearance). The tab bar itself is hidden
  // in immersive mode, so we don't touch its trait (which also leaked).
  private weak var styledNavBar: UINavigationBar?

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil {
      applyChrome()
    } else {
      styledNavBar?.overrideUserInterfaceStyle = .unspecified
      styledNavBar = nil
    }
  }

  private func applyChrome() {
    let style: UIUserInterfaceStyle = model.theme?.dark == true ? .dark : .light
    DispatchQueue.main.async { [weak self] in
      guard let self, let bar = self.findViewController()?.navigationController?.navigationBar else { return }
      bar.overrideUserInterfaceStyle = style
      self.styledNavBar = bar
    }
  }

  deinit {
    let bar = styledNavBar
    DispatchQueue.main.async { bar?.overrideUserInterfaceStyle = .unspecified }
  }

  private func findViewController() -> UIViewController? {
    var responder: UIResponder? = self
    while let r = responder {
      if let vc = r as? UIViewController { return vc }
      responder = r.next
    }
    return nil
  }
}
