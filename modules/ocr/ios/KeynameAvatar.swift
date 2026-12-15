// KeynameAvatar.swift
// Core Graphics renderer for avatar-v1. See SPEC.md.
// Assumes a top-left origin, as in SwiftUI Canvas and UIGraphicsImageRenderer.
import CoreGraphics
import CryptoKit
import Foundation
import SwiftUI
import UIKit

public struct KeynameAvatarParams {
    public let hue1: Double
    public let hue2: Double
    public let angle: Double      // degrees, clockwise
    public let petals: Int        // 3...8
    public let kind: Int          // 0 ellipse, 1 circle, 2 rounded rectangle
    public let d: Double
    public let l: Double
    public let w: Double
    public let skew: Double       // degrees
    public let rot: Double        // degrees
    public let ring: [Bool]       // 32 slots
    public let sealCount: Int     // 9...16
    public let sealPhase: Double  // radians

    public init(name: String) {
        let canon = name.trimmingCharacters(in: .whitespacesAndNewlines)
            .precomposedStringWithCanonicalMapping
            .lowercased()
        let digest = SHA256.hash(data: Data(("avatar-v1:" + canon).utf8))
        let b = Array(digest).map { Int($0) }

        let offsets: [Double] = [35, 60, -35, -60, 90, -90]
        let skews: [Double] = [0, 0, 24, -24, 40, -40]
        let baseHue = Double((b[0] << 8) | b[1]) / 65536 * 360
        let count = 3 + b[4] % 6
        let shape = b[5] % 3
        let dist = Double(13 + b[6] % 9)
        let length = min(38 - dist, Double(14 + b[7] % 9))

        hue1 = baseHue
        hue2 = baseHue + offsets[b[2] % 6]
        angle = Double(b[3] % 8) * 45
        petals = count
        kind = shape
        d = dist
        l = length
        w = shape == 1 ? length : Double(6 + b[8] % 8)
        skew = skews[b[9] % 6]
        rot = Double(b[10] % 8) * (360 / Double(count) / 8)
        ring = (0..<32).map { ((b[12 + ($0 >> 3)] >> ($0 & 7)) & 1) == 1 }
        sealCount = 9 + b[17] % 8
        sealPhase = Double(b[18] % 8) * .pi / 4
    }
}

public enum KeynameAvatar {
    static let ringRadius: Double = 41.5
    static let ringWidth: Double = 1.6

    /// Ring arcs as (startDeg, endDeg), clockwise from 12 o'clock.
    static func ringArcs(_ ring: [Bool]) -> [(Double, Double)] {
        let n = ring.count
        func on(_ i: Int) -> Bool { ring[((i % n) + n) % n] }
        guard let s = (0..<n).first(where: { on($0) && !on($0 - 1) }) else { return [] }
        let step = 360 / Double(n)
        let pad: Double = (ringWidth / 2 + 0.9) / ringRadius * 180 / .pi
        var arcs: [(Double, Double)] = []
        var i = 0
        while i < n {
            guard on(s + i) else { i += 1; continue }
            var len = 1
            while i + len < n, on(s + i + len) { len += 1 }
            arcs.append((Double(s + i) * step + pad, Double(s + i + len) * step - pad))
            i += len
        }
        return arcs
    }

    static func oklch(_ L: Double, _ C: Double, _ hDeg: Double) -> CGColor {
        let h = hDeg * .pi / 180
        let a = C * cos(h)
        let b = C * sin(h)
        let l = pow(L + 0.3963377774 * a + 0.2158037573 * b, 3)
        let m = pow(L - 0.1055613458 * a - 0.0638541728 * b, 3)
        let s = pow(L - 0.0894841775 * a - 1.291485548 * b, 3)
        func enc(_ x: Double) -> CGFloat {
            let c = min(1, max(0, x))
            let v = c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055
            return CGFloat((v * 255).rounded() / 255)
        }
        return CGColor(
            srgbRed: enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
            green: enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            blue: enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
            alpha: 1)
    }

    /// Draws into a context with a top-left origin. `size` is in points.
    public static func draw(_ p: KeynameAvatarParams, in ctx: CGContext, size: CGFloat) {
        let full = size >= 48
        let srgb = CGColorSpace(name: CGColorSpace.sRGB)!
        func white(_ a: CGFloat) -> CGColor { CGColor(srgbRed: 1, green: 1, blue: 1, alpha: a) }
        func black(_ a: CGFloat) -> CGColor { CGColor(srgbRed: 0, green: 0, blue: 0, alpha: a) }
        func gradient(_ colors: [CGColor], _ stops: [CGFloat]) -> CGGradient {
            CGGradient(colorsSpace: srgb, colors: colors as CFArray, locations: stops)!
        }
        let center = CGPoint(x: 50, y: 50)

        let seal = CGMutablePath()
        let n = p.sealCount * 12
        for i in 0..<n {
            let t = Double(i) / Double(n) * 2 * .pi
            let r = 47 + 2.2 * cos(Double(p.sealCount) * t + p.sealPhase)
            let pt = CGPoint(x: 50 + r * sin(t), y: 50 - r * cos(t))
            if i == 0 { seal.move(to: pt) } else { seal.addLine(to: pt) }
        }
        seal.closeSubpath()

        ctx.saveGState()
        ctx.scaleBy(x: size / 100, y: size / 100)

        ctx.saveGState()
        ctx.addPath(seal)
        ctx.clip()

        // 1. Seal fill
        let a = p.angle * .pi / 180
        ctx.drawLinearGradient(
            gradient([oklch(0.78, 0.15, p.hue1), oklch(0.60, 0.19, p.hue2)], [0, 1]),
            start: CGPoint(x: 50 + 50 * sin(a), y: 50 - 50 * cos(a)),
            end: CGPoint(x: 50 - 50 * sin(a), y: 50 + 50 * cos(a)),
            options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])

        // 2. Sheen
        let sheen = CGPoint(x: 30, y: 22)
        ctx.drawRadialGradient(
            gradient([white(0.34), white(0), white(0)], [0, 0.55, 1]),
            startCenter: sheen, startRadius: 0, endCenter: sheen, endRadius: 80, options: [])

        // 3. Petals
        ctx.saveGState()
        if full {
            ctx.translateBy(x: 50, y: 50)
            ctx.scaleBy(x: 0.84, y: 0.84)
            ctx.translateBy(x: -50, y: -50)
        }
        let cy = 50 - p.d
        let rect = CGRect(x: 50 - p.w, y: cy - p.l, width: 2 * p.w, height: 2 * p.l)
        let corner = min(p.w, p.l) * 0.55
        let petal = p.kind == 2
            ? CGPath(roundedRect: rect, cornerWidth: corner, cornerHeight: corner, transform: nil)
            : CGPath(ellipseIn: rect, transform: nil)
        ctx.setFillColor(white(0.2 + 0.6 / CGFloat(p.petals)))
        ctx.setStrokeColor(white(0.4))
        ctx.setLineWidth(0.6)
        for i in 0..<p.petals {
            ctx.saveGState()
            ctx.translateBy(x: 50, y: 50)
            ctx.rotate(by: (p.rot + Double(i) * 360 / Double(p.petals)) * .pi / 180)
            ctx.translateBy(x: -50, y: -50)
            ctx.translateBy(x: 50, y: cy)
            ctx.rotate(by: p.skew * .pi / 180)
            ctx.translateBy(x: -50, y: -cy)
            ctx.addPath(petal)
            ctx.drawPath(using: .fillStroke)
            ctx.restoreGState()
        }
        ctx.restoreGState()

        // 4. Code ring
        if full {
            ctx.setStrokeColor(white(0.8))
            ctx.setLineWidth(ringWidth)
            ctx.setLineCap(.round)
            for (a0, a1) in ringArcs(p.ring) {
                ctx.addArc(center: center, radius: ringRadius,
                           startAngle: (a0 - 90) * .pi / 180,
                           endAngle: (a1 - 90) * .pi / 180,
                           clockwise: false)
                ctx.strokePath()
            }
        }

        // 5. Glow
        ctx.drawRadialGradient(
            gradient([white(0.95), white(0.7), white(0)], [0, 0.4, 1]),
            startCenter: center, startRadius: 0, endCenter: center, endRadius: 15, options: [])

        // 6. Vignette
        ctx.drawRadialGradient(
            gradient([black(0), black(0), black(0.12)], [0, 0.68, 1]),
            startCenter: center, startRadius: 0, endCenter: center, endRadius: 50, options: [])

        ctx.restoreGState() // end clip

        // 7. Outline
        ctx.addPath(seal)
        ctx.setStrokeColor(white(0.2))
        ctx.setLineWidth(0.8)
        ctx.strokePath()

        ctx.restoreGState()
    }

    public static func image(name: String, size: CGFloat) -> UIImage {
        let p = KeynameAvatarParams(name: name)
        return UIGraphicsImageRenderer(size: CGSize(width: size, height: size)).image {
            draw(p, in: $0.cgContext, size: size)
        }
    }
}

public struct KeynameAvatarView: View {
    private let params: KeynameAvatarParams
    private let size: CGFloat

    public init(name: String, size: CGFloat = 64) {
        params = KeynameAvatarParams(name: name)
        self.size = size
    }

    public var body: some View {
        Canvas { context, canvasSize in
            context.withCGContext { cg in
                KeynameAvatar.draw(params, in: cg, size: min(canvasSize.width, canvasSize.height))
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}
