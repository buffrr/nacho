import ExpoModulesCore
import SwiftUI
import UIKit

// Keyname morph avatar — native iOS port of keyname-avatar-morph-spec. The seal
// (avatar-v1) glides into the next name's seal on every keystroke: colours and
// outline slide, old petals/ring turn away as the new ones open. Builds on the
// avatar-v1 drawing (KeynameAvatar.swift): reuses KeynameAvatarParams, oklch and
// ringArcs; this file only adds how the values move. SwiftUI Canvas + TimelineView.

private let MCX: CGFloat = 50, MCY: CGFloat = 50

private func clamp01(_ x: Double) -> Double { x < 0 ? 0 : x > 1 ? 1 : x }
private func outE(_ x: Double) -> Double { let c = clamp01(x); let k = 1 - c; return 1 - k * k * k }
private func ssE(_ x: Double) -> Double { let c = clamp01(x); return c * c * (3 - 2 * c) }
private func inoutE(_ x: Double) -> Double {
  let c = clamp01(x)
  return c < 0.5 ? 4 * c * c * c : 1 - pow(-2 * c + 2, 3) / 2
}

// avatar-v1 end colours for a name, as RGB 0..255 (top = light, bottom = deep).
private func endColors(_ p: KeynameAvatarParams) -> (top: [Double], bottom: [Double]) {
  func rgb(_ L: Double, _ C: Double, _ h: Double) -> [Double] {
    let c = KeynameAvatar.oklch(L, C, h).components ?? [1, 1, 1, 1]
    return [Double(c[0]) * 255, Double(c[1]) * 255, Double(c[2]) * 255]
  }
  return (rgb(0.78, 0.15, p.hue1), rgb(0.60, 0.19, p.hue2))
}

private final class MorphSet {
  let v: KeynameAvatarParams
  var p: Double, m: Double, a: Double, spin: Double, live: Bool
  init(_ v: KeynameAvatarParams, p: Double, m: Double, live: Bool) {
    self.v = v; self.p = p; self.m = m; self.a = 1; self.spin = 0; self.live = live
  }
}

private final class MorphState {
  var name: String = ""
  var top: [Double] = [255, 255, 255]
  var bottom: [Double] = [255, 255, 255]
  var ang: Double = 0
  var sets: [MorphSet] = []
  var t: Double = 0
  var come: Double = 0
  var lastDate: Date?
  // Loader phase (keyname-avatar-resolve-loader-spec): the idle turn speeds up
  // while resolving and eases back as the avatar lands.
  var phase: String = "idle"
  var rt: Double = 0 // seconds since resolving began
  var lt: Double = 0 // seconds since landing began
  // Petal + ring rotation. Normally they turn with the idle clock; during the
  // landing they ease to the orientation the STATIC avatar draws, so the hand-off
  // to the profile/card seal is seamless (no petal "snap"). Petals have
  // petal-fold symmetry, so they settle to the nearest 360/petals (a small turn);
  // the ring's pattern is unique per name, so it settles to the nearest full turn.
  var petalRot: Double = 0
  var ringRot: Double = 0
  private var pRot0 = 0.0, pRotT = 0.0, rRot0 = 0.0, rRotT = 0.0

  func reset() { sets = []; come = 0; t = 0; name = "" }

  func setPhase(_ p: String) {
    guard p != phase else { return }
    if p == "resolving" { rt = 0 }
    if p == "landing" {
      lt = 0
      pRot0 = 6 * t
      rRot0 = -3.75 * t
      let sym = 360 / Double(max(1, sets.last?.v.petals ?? 6))
      pRotT = (pRot0 / sym).rounded() * sym
      rRotT = (rRot0 / 360).rounded() * 360
    }
    if p == "idle" { rt = 0; lt = 0 }
    phase = p
  }

  // Real seconds since the previous frame (0 on the first), for step().
  func tick(_ now: Date) -> Double {
    let dt = lastDate.map { now.timeIntervalSince($0) } ?? 0
    lastDate = now
    return dt
  }

  func update(_ newName: String) {
    guard newName != name else { return }
    let v = KeynameAvatarParams(name: newName)
    name = newName
    let (tp, bt) = endColors(v)
    if sets.isEmpty {
      top = tp; bottom = bt; ang = v.angle
      sets = [MorphSet(v, p: 0, m: 1, live: true)]
    } else {
      for s in sets { s.live = false }
      sets.append(MorphSet(v, p: 0.1, m: 0, live: true))
      if sets.count > 4 { sets.removeFirst() }
    }
  }

  func step(_ dtRaw: Double) {
    let dt = min(dtRaw, 0.05)
    if phase == "resolving" { rt += dt }
    if phase == "landing" { lt += dt }
    let d = phase == "landing" ? inoutE(clamp01(lt / 0.75)) : 0
    let rate = 1 + 8 * ssE(clamp01(rt / 0.6)) * (1 - d)
    t += dt * rate
    if phase == "landing" {
      petalRot = pRot0 + (pRotT - pRot0) * d
      ringRot = rRot0 + (rRotT - rRot0) * d
    } else {
      petalRot = 6 * t
      ringRot = -3.75 * t
    }
    come = min(1, come + dt / 0.5)
    guard let live = sets.last else { return }
    let (vt, vb) = endColors(live.v)
    let k = 1 - exp(-9 * dt)
    for c in 0..<3 {
      top[c] += (vt[c] - top[c]) * k
      bottom[c] += (vb[c] - bottom[c]) * k
    }
    let delta = ((live.v.angle - ang).truncatingRemainder(dividingBy: 360) + 540)
      .truncatingRemainder(dividingBy: 360) - 180
    ang += delta * k
    for s in sets {
      if s.live { s.p = min(1, s.p + dt / 0.75); s.m = min(1, s.m + dt / 0.3) }
      else { s.a = max(0, s.a - dt / 0.3); s.spin += 140 * dt }
    }
    sets.removeAll { !$0.live && $0.a == 0 }
  }
}

final class KeynameMorphModel: ObservableObject {
  @Published var name: String = ""
  @Published var phase: String = "idle"
}

struct KeynameMorphRoot: View {
  @ObservedObject var model: KeynameMorphModel
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var state = MorphState()

  var body: some View {
    TimelineView(.animation) { tl in
      Canvas { ctx, size in
        state.update(model.name)
        state.setPhase(model.phase)
        if reduceMotion {
          // Still avatar of the current name, swapped at once.
          if state.sets.isEmpty { state.update(model.name) }
          state.come = 1; state.t = 0
          for s in state.sets where !s.live { s.a = 0 }
          state.sets.removeAll { !$0.live && $0.a == 0 }
          for s in state.sets { s.p = 1; s.m = 1 }
        } else {
          state.step(state.tick(tl.date))
        }
        draw(&ctx, size: size)
      }
      .accessibilityHidden(true)
    }
  }

  private func draw(_ ctx: inout GraphicsContext, size: CGSize) {
    guard let live = state.sets.last else { return }
    let s = min(size.width, size.height)
    let full = s >= 48
    let scale = s / 100
    ctx.scaleBy(x: scale, y: scale)

    let come = state.come
    let bump = state.sets.count > 1 ? 0.06 * sin(.pi * live.m) : 0
    let z = (0.8 + 0.2 * outE(come)) * (1 + bump)
    let alpha = min(1, come / 0.4)
    let t = state.t

    // Whole-avatar scale about centre.
    ctx.translateBy(x: MCX, y: MCY)
    ctx.scaleBy(x: z, y: z)
    ctx.translateBy(x: -MCX, y: -MCY)
    ctx.opacity = alpha

    let outline = outlinePath()

    // 1) Background gradient + 2) sheen, clipped to the outline.
    ctx.drawLayer { layer in
      layer.clip(to: outline)
      let a = state.ang * .pi / 180
      let topC = color(state.top), botC = color(state.bottom)
      layer.fill(Rectangle().path(in: CGRect(x: 0, y: 0, width: 100, height: 100)),
                 with: .linearGradient(Gradient(colors: [topC, botC]),
                                       startPoint: CGPoint(x: 50 + 50 * sin(a), y: 50 - 50 * cos(a)),
                                       endPoint: CGPoint(x: 50 - 50 * sin(a), y: 50 + 50 * cos(a))))
      layer.fill(outline, with: .radialGradient(
        Gradient(stops: [.init(color: .white.opacity(0.34), location: 0), .init(color: .white.opacity(0), location: 0.55)]),
        center: CGPoint(x: 30, y: 22), startRadius: 0, endRadius: 80))
    }

    // 3) Petals, per set oldest first. (Opacity formulas omit the whole-avatar
    // `alpha`; the global ctx.opacity above applies it once.)
    for set in state.sets {
      drawPetals(&ctx, set, rot: state.petalRot, full: full)
    }

    // 4) Ring (size >= 48).
    if full {
      for set in state.sets { drawRing(&ctx, set, rot: state.ringRot) }
    }

    // 5) Glow.
    let glow = 0.6 + 0.4 * outE(come)
    let gr = 15 * glow * (1 + 0.05 * sin(1.7 * t))
    ctx.fill(Circle().path(in: CGRect(x: 50 - gr, y: 50 - gr, width: 2 * gr, height: 2 * gr)),
             with: .radialGradient(
              Gradient(stops: [.init(color: .white.opacity(0.95), location: 0),
                               .init(color: .white.opacity(0.7), location: 0.4),
                               .init(color: .white.opacity(0), location: 1)]),
              center: CGPoint(x: 50, y: 50), startRadius: 0, endRadius: gr))

    // 6) Vignette + 7) outline stroke, on the current outline.
    ctx.fill(outline, with: .radialGradient(
      Gradient(stops: [.init(color: .black.opacity(0), location: 0.68), .init(color: .black.opacity(0.12), location: 1)]),
      center: CGPoint(x: 50, y: 50), startRadius: 0, endRadius: 50))
    ctx.stroke(outline, with: .color(.white.opacity(0.2)), lineWidth: 0.8)
  }

  // The 192-point blended seal outline (weighted ripple of the live + leaving sets).
  private func outlinePath() -> Path {
    let w = ssE(state.sets.last?.m ?? 1)
    let gone = state.sets.filter { !$0.live }.reduce(0.0) { $0 + $1.a }
    func weight(_ s: MorphSet) -> Double {
      if s.live { return gone > 0 ? w : 1 }
      return gone > 0 ? (1 - w) * s.a / gone : 0
    }
    var path = Path()
    let n = 192
    for i in 0..<n {
      let th = Double(i) / Double(n) * 2 * .pi
      var r = 47.0
      for s in state.sets {
        r += 2.2 * weight(s) * cos(Double(s.v.sealCount) * th + s.v.sealPhase)
      }
      let pt = CGPoint(x: 50 + r * sin(th), y: 50 - r * cos(th))
      if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
    }
    path.closeSubpath()
    return path
  }

  private func drawPetals(_ ctx: inout GraphicsContext, _ s: MorphSet, rot: Double, full: Bool) {
    let v = s.v
    for i in 0..<v.petals {
      let q = outE((s.p - 0.12 - 0.05 * Double(i)) / 0.5)
      if q == 0 || s.a == 0 { continue }
      let turn = v.rot + Double(i) * 360 / Double(v.petals) - 80 * (1 - q) + s.spin + rot
      let pScale = q * (0.7 + 0.3 * s.a) * (full ? 0.84 : 1)
      let fillOp = (0.2 + 0.6 / Double(v.petals)) * q * s.a
      let strokeOp = 0.4 * q * s.a
      let cy = 50 - v.d
      let rect = CGRect(x: 50 - v.w, y: cy - v.l, width: 2 * v.w, height: 2 * v.l)
      let petal: Path = v.kind == 2
        ? Path(roundedRect: rect, cornerRadius: min(v.w, v.l) * 0.55)
        : Path(ellipseIn: rect)
      ctx.drawLayer { l in
        l.translateBy(x: 50, y: 50); l.rotate(by: .degrees(turn)); l.scaleBy(x: pScale, y: pScale); l.translateBy(x: -50, y: -50)
        l.translateBy(x: 50, y: cy); l.rotate(by: .degrees(v.skew)); l.translateBy(x: -50, y: -cy)
        l.fill(petal, with: .color(.white.opacity(fillOp)))
        l.stroke(petal, with: .color(.white.opacity(strokeOp)), lineWidth: 0.6)
      }
    }
  }

  private func drawRing(_ ctx: inout GraphicsContext, _ s: MorphSet, rot: Double) {
    let q = outE((s.p - 0.4) / 0.55)
    if q == 0 || s.a == 0 { return }
    let turn = rot - 0.5 * s.spin
    let op = 0.8 * s.a
    let R: CGFloat = 41.5
    ctx.drawLayer { l in
      l.translateBy(x: 50, y: 50); l.rotate(by: .degrees(turn)); l.translateBy(x: -50, y: -50)
      for (a0, a1) in KeynameAvatar.ringArcs(s.v.ring) {
        let end = a0 + (a1 - a0) * q
        var arc = Path()
        arc.addArc(center: CGPoint(x: 50, y: 50), radius: R,
                   startAngle: .degrees(a0 - 90), endAngle: .degrees(end - 90), clockwise: false)
        l.stroke(arc, with: .color(.white.opacity(op)), style: StrokeStyle(lineWidth: 1.6, lineCap: .round))
      }
    }
  }

  private func color(_ rgb: [Double]) -> Color {
    Color(red: clamp01(rgb[0] / 255), green: clamp01(rgb[1] / 255), blue: clamp01(rgb[2] / 255))
  }
}

// MARK: - Expo view host

class KeynameMorphView: ExpoView {
  private let model = KeynameMorphModel()
  private var host: UIHostingController<KeynameMorphRoot>?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    let hc = UIHostingController(rootView: KeynameMorphRoot(model: model))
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

  func setName(_ v: String) { model.name = v }
  func setPhase(_ v: String) { model.phase = v }
}
