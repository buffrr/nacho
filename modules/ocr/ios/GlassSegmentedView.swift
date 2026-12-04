import ExpoModulesCore
import SwiftUI

// A Liquid-Glass segmented control (iOS 26) for the owned-handle tabs
// (Info | Appearance | Certificate). Unlike UISegmentedControl / Picker(.segmented)
// there is NO track behind the whole control: the labels are centred and only the
// SELECTED label wears a glass capsule sized to its text — and that capsule MORPHS
// between tabs (GlassEffectContainer + matchedGeometryEffect) the way iMessage's
// does. Pre-iOS-26 falls back to a translucent sliding capsule. Keep the JS
// contract (items / selected / onSelect) identical to the Android version.

private extension Color {
  init(hexString: String) {
    let s = hexString.hasPrefix("#") ? String(hexString.dropFirst()) : hexString
    var n: UInt64 = 0
    Scanner(string: s).scanHexInt64(&n)
    self.init(.sRGB,
              red: Double((n >> 16) & 0xff) / 255,
              green: Double((n >> 8) & 0xff) / 255,
              blue: Double(n & 0xff) / 255,
              opacity: 1)
  }
}

fileprivate struct SegItem: Decodable, Identifiable { let key: String; let label: String; var id: String { key } }

final class GlassSegmentedModel: ObservableObject {
  @Published fileprivate var items: [SegItem] = []
  @Published var selected: String = ""
  @Published var tint: String = "#000000"

  func setItems(_ json: String) {
    items = (try? JSONDecoder().decode([SegItem].self, from: Data(json.utf8))) ?? []
  }
}

// Captures each segment's frame (in the control's coordinate space) so a drag can
// hit-test which tab the finger is over.
private struct SegFramesKey: PreferenceKey {
  static var defaultValue: [String: CGRect] = [:]
  static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) {
    value.merge(nextValue(), uniquingKeysWith: { $1 })
  }
}

struct GlassSegmentedRoot: View {
  @ObservedObject var model: GlassSegmentedModel
  var onSelect: (String) -> Void
  @State private var frames: [String: CGRect] = [:]
  @State private var dragX: CGFloat? = nil   // live finger x while dragging
  @State private var dragging = false
  @State private var pressed = false         // finger down → pill enlarged (held)

  private let space = "glass-seg"

  // Tabs sorted left→right with their captured frames.
  private var rects: [(key: String, rect: CGRect)] {
    model.items.compactMap { item in frames[item.key].map { (key: item.key, rect: $0) } }
      .sorted { $0.rect.midX < $1.rect.midX }
  }

  // The tab whose centre is nearest an x (for drag highlight + release commit).
  private func nearest(_ x: CGFloat) -> String {
    rects.min(by: { abs($0.rect.midX - x) < abs($1.rect.midX - x) })?.key ?? model.selected
  }

  // Which label is highlighted: the hovered tab while dragging, else the selection.
  private var activeKey: String {
    if let x = dragX { return nearest(x) }
    return model.selected
  }

  // The pill rect. At rest it's exactly the selected tab. While dragging it CENTRES
  // on the finger and interpolates its width between the two neighbouring tab
  // centres — so you see it slide AND stretch (morph) continuously as you drag.
  private var pill: CGRect {
    let rs = rects
    guard !rs.isEmpty else { return .zero }
    guard let x = dragX else { return frames[model.selected] ?? rs[0].rect }
    let cx = min(max(x, rs.first!.rect.midX), rs.last!.rect.midX)
    var lo = rs[0], hi = rs[rs.count - 1]
    for i in 0..<rs.count - 1 where cx <= rs[i + 1].rect.midX { lo = rs[i]; hi = rs[i + 1]; break }
    let span = hi.rect.midX - lo.rect.midX
    let t = span > 0 ? (cx - lo.rect.midX) / span : 0
    let w = lo.rect.width + (hi.rect.width - lo.rect.width) * t
    return CGRect(x: cx - w / 2, y: lo.rect.minY, width: w, height: lo.rect.height)
  }

  private func commit(_ x: CGFloat) {
    let target = nearest(x)
    let changed = target != model.selected
    dragging = false
    // Release: shrink the pill back with a bounce and settle onto the target tab,
    // in one animation (handles tap, hold, and drag-to-release alike).
    withAnimation(.bouncy(duration: 0.44, extraBounce: 0.2)) {
      pressed = false
      dragX = nil
      model.selected = target
    }
    if changed { onSelect(target) }
  }

  var body: some View {
    let textColor = Color(hexString: model.tint)
    ZStack(alignment: .topLeading) {
      indicator(textColor: textColor)
        .frame(width: pill.width, height: pill.height)
        // Enlarge while held (down / dragging), spring back on release — iMessage.
        .scaleEffect(pressed ? 1.22 : 1)
        // offset (not position) so the indicator doesn't expand the ZStack — that
        // keeps it sized to the labels, so frame(maxWidth:.infinity) centres them.
        .offset(x: pill.minX, y: pill.minY)

      HStack(spacing: 4) {
        ForEach(model.items) { item in
          Text(item.label)
            .font(.subheadline.weight(.semibold))
            .foregroundColor(item.key == activeKey ? textColor : textColor.opacity(0.5))
            .padding(.horizontal, 16)
            .padding(.vertical, 9)
            .background(
              GeometryReader { geo in
                Color.clear.preference(key: SegFramesKey.self, value: [item.key: geo.frame(in: .named(space))])
              }
            )
        }
      }
    }
    .coordinateSpace(name: space)
    .onPreferenceChange(SegFramesKey.self) { frames = $0 }
    .contentShape(Rectangle())
    // One gesture: touch-down enlarges the pill (and holds it enlarged); a small
    // movement threshold then turns it into a drag where the pill follows + morphs.
    .gesture(
      DragGesture(minimumDistance: 0, coordinateSpace: .named(space))
        .onChanged { v in
          if !pressed {
            withAnimation(.spring(response: 0.22, dampingFraction: 0.68)) { pressed = true }
          }
          if dragging || abs(v.translation.width) > 6 {
            dragging = true
            dragX = v.location.x
          }
        }
        .onEnded { v in commit(v.location.x) }
    )
    .frame(maxWidth: .infinity)
  }

  @ViewBuilder
  private func indicator(textColor: Color) -> some View {
    if #available(iOS 26.0, *) {
      Color.clear.glassEffect(.regular.interactive(), in: .capsule)
    } else {
      Capsule().fill(textColor.opacity(0.14))
    }
  }
}

// MARK: - Expo view host

class GlassSegmentedView: ExpoView {
  private let onSelect = EventDispatcher()
  private let model = GlassSegmentedModel()
  private var host: UIHostingController<GlassSegmentedRoot>?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    let root = GlassSegmentedRoot(model: model) { [weak self] key in
      self?.onSelect(["key": key])
    }
    let hc = UIHostingController(rootView: root)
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

  func setItems(_ json: String) { model.setItems(json) }
  func setSelected(_ value: String) { model.selected = value }
  func setTint(_ value: String) { model.tint = value }
}
