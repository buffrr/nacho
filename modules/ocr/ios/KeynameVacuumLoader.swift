import ExpoModulesCore
import SwiftUI
import UIKit

// Keyname vacuum loader — native iOS port of the web hero, to keyname-loader-spec.
// The hex characters of a public key are pulled into a line that draws the keyname
// symbol, looping until the name resolves. SwiftUI Canvas inside TimelineView, with
// Path.trimmedPath for the drawn line and a source-atop layer for the imprints.

// MARK: - Geometry (symbol space is 48 units)

private let RING_D =
  "M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z"
private let SWIRL_D =
  "M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067"

private let CX: CGFloat = 19.082
private let CY: CGFloat = 15.738
private let LR: CGFloat = 30.905
private let LS: CGFloat = 113.820
private let LT: CGFloat = LR + LS
private let SW: CGFloat = 2.6

// MARK: - Timeline constants (web values / 2; see spec)

private let REST = 0.45, FLY = 0.75, LEAD = 0.16, F = 0.59, SPREAD = 1.8
private let DONE = 3.0, HOLD = 0.475, WIPE = 3.475, OUT = 0.6, LOOP = 4.075
private let HEX = Array("0123456789abcdef")

private func clamp01(_ x: Double) -> Double { x < 0 ? 0 : x > 1 ? 1 : x }
private func clampv(_ x: Double, _ a: Double, _ b: Double) -> Double { x < a ? a : x > b ? b : x }
private func ss(_ x: Double) -> Double { let c = clamp01(x); return c * c * (3 - 2 * c) }

// Minimal path builder for the M/C/L/V/H/Z (absolute) commands used by the symbol.
private func makePath(_ d: String) -> Path {
  var p = Path()
  var i = d.startIndex
  var nums: [CGFloat] = []
  var cur = CGPoint.zero
  func readNums(_ from: inout String.Index) -> [CGFloat] {
    var out: [CGFloat] = []
    var token = ""
    while from < d.endIndex {
      let ch = d[from]
      if ch.isNumber || ch == "." || ch == "-" || ch == "e" || ch == "E" {
        if (ch == "-" && !token.isEmpty && token.last != "e" && token.last != "E") {
          out.append(CGFloat(Double(token) ?? 0)); token = String(ch)
        } else { token.append(ch) }
        from = d.index(after: from)
      } else if ch == " " || ch == "," {
        if !token.isEmpty { out.append(CGFloat(Double(token) ?? 0)); token = "" }
        from = d.index(after: from)
      } else { break }
    }
    if !token.isEmpty { out.append(CGFloat(Double(token) ?? 0)) }
    return out
  }
  while i < d.endIndex {
    let cmd = d[i]; i = d.index(after: i)
    nums = readNums(&i)
    switch cmd {
    case "M": cur = CGPoint(x: nums[0], y: nums[1]); p.move(to: cur)
    case "L": cur = CGPoint(x: nums[0], y: nums[1]); p.addLine(to: cur)
    case "H": cur = CGPoint(x: nums[0], y: cur.y); p.addLine(to: cur)
    case "V": cur = CGPoint(x: cur.x, y: nums[0]); p.addLine(to: cur)
    case "C":
      var k = 0
      while k + 5 < nums.count {
        let c1 = CGPoint(x: nums[k], y: nums[k + 1])
        let c2 = CGPoint(x: nums[k + 2], y: nums[k + 3])
        cur = CGPoint(x: nums[k + 4], y: nums[k + 5])
        p.addCurve(to: cur, control1: c1, control2: c2)
        k += 6
      }
    case "Z", "z": p.closeSubpath()
    default: break
    }
  }
  return p
}

private let ringPath = makePath(RING_D)
private let swirlPath = makePath(SWIRL_D)

// Point at distance L (units) along the whole line (ring then swirl).
private func pointOnLine(_ L: CGFloat) -> CGPoint {
  if L < LR {
    let f = max(0.0001, min(1, L / LR))
    return ringPath.trimmedPath(from: 0, to: f).currentPoint ?? CGPoint(x: 24, y: CY)
  } else {
    let f = max(0.0001, min(1, (L - LR) / LS))
    return swirlPath.trimmedPath(from: 0, to: f).currentPoint ?? CGPoint(x: 24, y: 10.82)
  }
}

// MARK: - Layout (recomputed on size change)

private struct Cell {
  var x: CGFloat, y: CGFloat
  var d: CGFloat, a0: CGFloat
  var f: Double
  var tx: CGFloat, ty: CGFloat, rf: CGFloat
  var dl: Double, rot: Double, R: Double
  var stick: Bool
}

private struct Layout {
  var size: CGSize = .zero
  var bare = false
  var pad: CGFloat = 0
  var cols = 0, rows = 0, n = 0
  var cw: CGFloat = 0, ch: CGFloat = 0, fs: CGFloat = 0
  var D: CGFloat = 0, S: CGFloat = 1
  var C: CGPoint = .zero
  var cells: [Cell] = []
}

private func seededNoise(_ count: Int) -> [Double] {
  var a: UInt32 = 99
  func next() -> Double {
    a = a &+ 0x6d2b79f5
    var t = (a ^ (a >> 15)) &* (1 | a)
    t = (t &+ ((t ^ (t >> 7)) &* (61 | t))) ^ t
    return Double((t ^ (t >> 14)) & 0xffffffff) / 4294967296.0
  }
  return (0..<count).map { _ in next() }
}

private func computeLayout(_ size: CGSize) -> Layout {
  var L = Layout()
  L.size = size
  let W = size.width, H = size.height
  let m = min(W, H)
  L.bare = m < 96
  L.pad = CGFloat(clampv(0.06 * Double(m), 8, 30))
  let gw = W - 2 * L.pad, gh = H - 2 * L.pad
  var c = clampv((Double(gw * gh) * 1.1 / 144).squareRoot(), 12, 48)
  if (Double(gw) / (c / 1.1)) * (Double(gh) / c) > 288 {
    c = (Double(gw * gh) * 1.1 / 288).squareRoot()
  }
  L.rows = max(3, Int((Double(gh) / c).rounded()))
  L.cols = max(3, Int((Double(gw) / (c / 1.1)).rounded()))
  L.n = L.bare ? 0 : L.rows * L.cols
  L.cw = gw / CGFloat(L.cols)
  L.ch = gh / CGFloat(L.rows)
  L.fs = 0.68 * min(L.cw, L.ch)
  L.D = L.bare ? 0.72 * m : CGFloat(clampv(0.4 * Double(m), 40, 220))
  L.S = L.D / 48
  L.C = CGPoint(x: W / 2 - 1.87 * L.S, y: H / 2 - 5.41 * L.S)
  if L.bare { return L }

  var cells: [Cell] = []
  cells.reserveCapacity(L.n)
  for r in 0..<L.rows {
    for col in 0..<L.cols {
      let x = L.pad + L.cw * (CGFloat(col) + 0.5)
      let y = L.pad + L.ch * (CGFloat(r) + 0.5)
      let dx = x - L.C.x, dy = y - L.C.y
      cells.append(Cell(x: x, y: y, d: hypot(dx, dy), a0: atan2(dy, dx),
                        f: 0, tx: 0, ty: 0, rf: 0, dl: 0, rot: 0, R: 0, stick: false))
    }
  }
  let noise = seededNoise(L.n)
  let order = (0..<L.n).sorted {
    Double(cells[$0].d) + noise[$0] * Double(L.cw) * 0.7
      < Double(cells[$1].d) + noise[$1] * Double(L.cw) * 0.7
  }
  for (rank, idx) in order.enumerated() {
    let f = (Double(rank) + 0.5) / Double(L.n)
    let Lp = CGFloat(f) * LT
    let p = pointOnLine(Lp)
    let tx = (p.x - CX) * L.S, ty = (p.y - CY) * L.S
    var dl = (Double(atan2(ty, tx)) - Double(cells[idx].a0)).truncatingRemainder(dividingBy: 2 * .pi)
    if dl < 0 { dl += 2 * .pi }
    if dl < 0.6 * .pi { dl += 2 * .pi }
    let a = pointOnLine(max(0, Lp - 0.4)), b = pointOnLine(min(LT, Lp + 0.4))
    var rot = Double(atan2(b.y - a.y, b.x - a.x))
    if cos(rot) < 0 { rot += .pi }
    let R = rot + 2 * .pi * (((0.6 * dl - rot) / (2 * .pi)).rounded())
    cells[idx].f = f
    cells[idx].tx = tx; cells[idx].ty = ty; cells[idx].rf = hypot(tx, ty)
    cells[idx].dl = dl; cells[idx].rot = rot; cells[idx].R = R
    cells[idx].stick = (rank % 2 == 0)
  }
  L.cells = cells
  return L
}

// Per-pass key: the hex chars shown this pass + which are dimmed.
private func keyFor(_ k: Int, _ n: Int) -> (chars: [Character], dim: [Bool]) {
  var a = UInt32(truncatingIfNeeded: k &* 7919 &+ 13)
  func next() -> Double {
    a = a &+ 0x6d2b79f5
    var t = (a ^ (a >> 15)) &* (1 | a)
    t = (t &+ ((t ^ (t >> 7)) &* (61 | t))) ^ t
    return Double((t ^ (t >> 14)) & 0xffffffff) / 4294967296.0
  }
  var ch: [Character] = [], dim: [Bool] = []
  for _ in 0..<max(1, n) { ch.append(HEX[Int(next() * 16) & 15]); dim.append(next() < 0.14) }
  return (ch, dim)
}

// MARK: - Model + SwiftUI view

enum KeynameLoaderPhase: String { case resolving, resolved, failed }

final class KeynameLoaderModel: ObservableObject {
  @Published var phase: KeynameLoaderPhase = .resolving
  @Published var foreground = Color.white
  @Published var surface = Color(red: 0.047, green: 0.047, blue: 0.055)
  var onFinished: () -> Void = {}
}

private struct FrameParams {
  var t: Double
  var k: Int
  var charMul: Double = 1
  var lineOverride: (Double, Double)? = nil
  var fire: Bool = false
}

// A reference cache so the layout and the phase-ending state can be updated inside
// the Canvas render closure without mutating SwiftUI @State during an update.
private final class LoaderCache {
  var layout = Layout()
  var lastPhase: KeynameLoaderPhase = .resolving
  var phaseStartT: Double? = nil
  var fired = false

  func ensure(_ size: CGSize) -> Layout {
    if layout.size != size { layout = computeLayout(size) }
    return layout
  }

  // Maps raw elapsed T + phase to what to draw, implementing the spec's endings.
  func frame(_ T: Double, _ phase: KeynameLoaderPhase) -> FrameParams {
    if phase != lastPhase {
      lastPhase = phase
      if phase == .resolving { phaseStartT = nil; fired = false }
      else if phaseStartT == nil { phaseStartT = T }
    }
    guard phase != .resolving, let ps = phaseStartT else {
      let k = Int(floor(T / LOOP)); return FrameParams(t: T - Double(k) * LOOP, k: k)
    }
    let k0 = Int(floor(ps / LOOP)); let t0 = ps - Double(k0) * LOOP
    if phase == .resolved {
      // Clock runs at 2.5× from the phase change until the symbol next completes.
      let tDone: Double; let kFinal: Int
      if t0 < DONE { tDone = Double(k0) * LOOP + DONE; kFinal = k0 }
      else if t0 < WIPE { tDone = ps; kFinal = k0 }
      else { tDone = Double(k0 + 1) * LOOP + DONE; kFinal = k0 + 1 }
      let tEff = ps + 2.5 * (T - ps)
      if tEff >= tDone { return FrameParams(t: DONE, k: kFinal, fire: true) }
      let k = Int(floor(tEff / LOOP)); return FrameParams(t: tEff - Double(k) * LOOP, k: k)
    }
    // failed: wipe whatever line is drawn (0.45s) and fade all characters (0.2s).
    let p = T - ps
    let charMul = 1 - clamp01(p / 0.2)
    let P0 = clamp01((t0 - REST - FLY) / SPREAD) * Double(LT)
    let w0 = ss(clampv((t0 - WIPE) / (0.75 * OUT), 0, 1)) * Double(LT)
    let wVis = w0 + (P0 - w0) * ss(clamp01(p / 0.45))
    return FrameParams(t: t0, k: k0, charMul: charMul, lineOverride: (wVis, P0), fire: p >= 0.45)
  }
}

struct KeynameVacuumRoot: View {
  @ObservedObject var model: KeynameLoaderModel
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var start = Date()
  @State private var cache = LoaderCache()

  var body: some View {
    if reduceMotion {
      Canvas { ctx, size in
        let L = cache.ensure(size)
        if model.phase != .resolving { fireOnce() }
        drawFrame(&ctx, layout: L, t: REST + FLY + 0.45 * SPREAD, k: 0)
      }
      .accessibilityLabel("Resolving keyname")
    } else {
      TimelineView(.animation) { tl in
        Canvas { ctx, size in
          let L = cache.ensure(size)
          let T = tl.date.timeIntervalSince(start)
          let p = cache.frame(T, model.phase)
          if p.fire { fireOnce() }
          drawFrame(&ctx, layout: L, t: p.t, k: p.k, charMul: p.charMul, lineOverride: p.lineOverride)
        }
        .accessibilityLabel("Resolving keyname")
      }
    }
  }

  private func fireOnce() {
    if cache.fired { return }
    cache.fired = true
    let cb = model.onFinished
    DispatchQueue.main.async { cb() }
  }

  // The unit→pt transform for the symbol.
  private func symbolTransform(_ L: Layout) -> CGAffineTransform {
    CGAffineTransform(translationX: L.C.x, y: L.C.y)
      .scaledBy(x: L.S, y: L.S)
      .translatedBy(x: -CX, y: -CY)
  }

  private func drawFrame(_ ctx: inout GraphicsContext, layout L: Layout, t: Double, k: Int,
                         charMul: Double = 1, lineOverride: (Double, Double)? = nil) {
    ctx.clip(to: Path(CGRect(origin: .zero, size: L.size)))
    let key = keyFor(k, L.n)
    let fg = rgba(model.foreground)
    let fgColor = model.foreground

    // Line positions (overridden during the `failed` wipe).
    let P = lineOverride?.1 ?? clamp01((t - REST - FLY) / SPREAD) * Double(LT)
    let w = lineOverride?.0 ?? ss(clampv((t - WIPE) / (0.75 * OUT), 0, 1)) * Double(LT)
    let pulse: Double = lineOverride == nil ? 1 + 0.05 * sin(.pi * clamp01((t - DONE) / 0.2)) : 1

    // 1) Characters in flight / grid.
    if !L.bare {
      for i in 0..<L.n {
        let cell = L.cells[i]
        let start_i = REST + cell.f * SPREAD
        let tau = t - start_i
        if tau >= FLY { continue }
        let baseDim = key.dim[i]
        if tau <= 0 {
          // sitting in cell (+ rattle in last 0.2s)
          let pre = clampv((tau + 0.2) / 0.2, 0, 1)
          let j = 0.05 * Double(L.fs) * pre * pre
          let ox = sin(47 * (Double(k) * LOOP + t) + Double(i)) * j
          let oy = cos(53 * (Double(k) * LOOP + t) + 2 * Double(i)) * j
          let col = baseDim ? color(mix(fg, rgba(model.surface), 0.45)) : fgColor
          drawChar(&ctx, key.chars[i], at: CGPoint(x: cell.x + ox, y: cell.y + oy),
                   size: L.fs, rot: 0, scale: 1, color: col, opacity: charMul)
        } else {
          let v = clamp01(tau / F)
          let g = ss(v)
          let r = Double(cell.d) + (Double(cell.rf) - Double(cell.d)) * ss(clamp01(v / 0.78))
          let theta = Double(cell.a0) + cell.dl * g
          let pos = CGPoint(x: Double(L.C.x) + r * cos(theta), y: Double(L.C.y) + r * sin(theta))
          let QF = 1.35 * Double(SW) * Double(L.S)
          let scale = 1 + (QF / Double(L.fs) - 1) * ss(clamp01(v / 0.85))
          let spin = cell.R * g
          let baseColor = baseDim ? mix(fg, rgba(model.surface), 0.45) : fg
          let col = color(mix(baseColor, fg, v))
          let op = (cell.stick ? 1.0 : 1 - 0.7 * ss(clamp01((v - 0.5) / 0.5))) * charMul
          drawChar(&ctx, key.chars[i], at: pos, size: L.fs, rot: spin, scale: scale,
                   color: col, opacity: op)
        }
      }
    }

    // 2) Lead (faint track ahead of the tip).
    let strength = clampv((t - REST - F) / 0.15, 0, 1) * (1 - clampv((t - DONE + 0.05) / 0.05, 0, 1))
    if strength > 0 && !L.bare && lineOverride == nil {
      let span = Double(LT) * (LEAD / SPREAD + 0.03)
      let tform = symbolTransform(L)
      for nSeg in 1...4 {
        let e = min(Double(LT), P + span * Double(nSeg) / 4)
        var seg = Path()
        appendLine(&seg, from: P, to: e, transform: tform)
        ctx.stroke(seg, with: .color(fgColor.opacity(0.07 * strength)),
                   style: StrokeStyle(lineWidth: Double(SW) * Double(L.S), lineCap: .butt))
      }
    }

    // 3) The line (+ 4) imprints), scaled by pulse about C.
    ctx.drawLayer { layer in
      layer.translateBy(x: L.C.x, y: L.C.y)
      layer.scaleBy(x: pulse, y: pulse)
      layer.translateBy(x: -L.C.x, y: -L.C.y)

      let tform = symbolTransform(L)
      var line = Path()
      appendLine(&line, from: w, to: P, transform: tform)
      let stroke = StrokeStyle(lineWidth: Double(SW) * Double(L.S), lineCap: .round, lineJoin: .round)

      // Draw the line, then imprints clipped to it via source-atop in a sublayer.
      layer.drawLayer { inner in
        inner.stroke(line, with: .color(fgColor), style: stroke)
        if !L.bare {
          inner.blendMode = .sourceAtop
          let QF = 1.35 * Double(SW) * Double(L.S)
          for i in 0..<L.n where L.cells[i].stick {
            let cell = L.cells[i]
            let start_i = REST + cell.f * SPREAD
            let a = clampv((t - start_i - FLY) / 0.03 + 1, 0, 1)
            if a <= 0 { continue }
            let op = a * (key.dim[i] ? 0.85 : 0.55)
            let at = CGPoint(x: L.C.x + cell.tx, y: L.C.y + cell.ty)
            drawChar(&inner, key.chars[i], at: at, size: CGFloat(QF),
                     rot: cell.rot, scale: 1, color: model.surface, opacity: op)
          }
        }
      }
    }

    // 5) Next key types in during the reset.
    if t > WIPE && !L.bare && lineOverride == nil {
      let nextKey = keyFor(k + 1, L.n)
      for i in 0..<L.n {
        let q = (t - WIPE - (Double(i) / Double(L.n)) * (OUT - 0.175)) / 0.15
        if q <= 0 { continue }
        let cell = L.cells[i]
        let ch: Character = q < 1 ? HEX[(i * 7 + Int(t * 24)) & 15] : nextKey.chars[i]
        let col = nextKey.dim[i] ? color(mix(fg, rgba(model.surface), 0.45)) : fgColor
        drawChar(&ctx, ch, at: CGPoint(x: cell.x, y: cell.y), size: L.fs, rot: 0, scale: 1,
                 color: col, opacity: clamp01(q))
      }
    }
  }

  // Append the drawn portion of the whole line (ring+swirl) between unit distances.
  private func appendLine(_ path: inout Path, from a: Double, to b: Double, transform: CGAffineTransform) {
    if b - a < 0.02 { return }
    let r0 = min(a, Double(LR)) / Double(LR), r1 = min(b, Double(LR)) / Double(LR)
    if r1 > r0 {
      path.addPath(ringPath.trimmedPath(from: CGFloat(max(0, r0)), to: CGFloat(min(1, r1))), transform: transform)
    }
    let s0 = max(0, a - Double(LR)) / Double(LS), s1 = max(0, b - Double(LR)) / Double(LS)
    if s1 > s0 {
      path.addPath(swirlPath.trimmedPath(from: CGFloat(max(0, s0)), to: CGFloat(min(1, s1))), transform: transform)
    }
  }

  private func drawChar(_ ctx: inout GraphicsContext, _ ch: Character, at point: CGPoint,
                        size: CGFloat, rot: Double, scale: Double, color: Color, opacity: Double) {
    let resolved = ctx.resolve(Text(String(ch))
      .font(.system(size: size, weight: .medium, design: .monospaced))
      .foregroundColor(color.opacity(opacity)))
    ctx.drawLayer { l in
      l.translateBy(x: point.x, y: point.y)
      if rot != 0 { l.rotate(by: .radians(rot)) }
      if scale != 1 { l.scaleBy(x: scale, y: scale) }
      l.draw(resolved, at: .zero, anchor: .center)
    }
  }

  // Colour helpers (RGBA 0..1).
  private func rgba(_ c: Color) -> (Double, Double, Double) {
    let ui = UIColor(c)
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    ui.getRed(&r, green: &g, blue: &b, alpha: &a)
    return (Double(r), Double(g), Double(b))
  }
  private func mix(_ a: (Double, Double, Double), _ b: (Double, Double, Double), _ t: Double) -> (Double, Double, Double) {
    (a.0 + (b.0 - a.0) * t, a.1 + (b.1 - a.1) * t, a.2 + (b.2 - a.2) * t)
  }
  private func color(_ c: (Double, Double, Double)) -> Color { Color(red: c.0, green: c.1, blue: c.2) }
}

// MARK: - Expo view host

class KeynameVacuumLoaderView: ExpoView {
  private let onFinished = EventDispatcher()
  private let model = KeynameLoaderModel()
  private var host: UIHostingController<KeynameVacuumRoot>?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    model.onFinished = { [weak self] in self?.onFinished([:]) }
    let hc = UIHostingController(rootView: KeynameVacuumRoot(model: model))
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

  func setPhase(_ v: String) { model.phase = KeynameLoaderPhase(rawValue: v) ?? .resolving }
  func setForeground(_ hex: String) { model.foreground = Color(hexString: hex) }
  func setSurface(_ hex: String) { model.surface = Color(hexString: hex) }
}

private extension Color {
  init(hexString: String) {
    let s = hexString.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
    var v: UInt64 = 0
    Scanner(string: s).scanHexInt64(&v)
    let r, g, b: Double
    if s.count == 3 {
      r = Double((v >> 8) & 0xf) / 15; g = Double((v >> 4) & 0xf) / 15; b = Double(v & 0xf) / 15
    } else {
      r = Double((v >> 16) & 0xff) / 255; g = Double((v >> 8) & 0xff) / 255; b = Double(v & 0xff) / 255
    }
    self = Color(red: r, green: g, blue: b)
  }
}
