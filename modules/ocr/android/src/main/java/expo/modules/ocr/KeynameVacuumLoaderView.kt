package expo.modules.ocr

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Typeface
import android.provider.Settings
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

// Keyname vacuum loader — native Android port of the web hero, to keyname-loader-spec.
// Mirrors the iOS SwiftUI view. Classic View + onDraw + postInvalidateOnAnimation,
// android.graphics Canvas, PathMeasure.getSegment for the line, and a SRC_ATOP layer
// for the imprints. No Compose / extra dependency.

private const val RING_D =
  "M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z"
private const val SWIRL_D =
  "M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067"

private const val CX = 19.082f
private const val CY = 15.738f
private const val LR = 30.905f
private const val LS = 113.820f
private const val LT = LR + LS
private const val SW = 2.6f

private const val REST = 0.45
private const val FLY = 0.75
private const val LEAD = 0.16
private const val FF = 0.59
private const val SPREAD = 1.8
private const val DONE = 3.0
private const val WIPE = 3.475
private const val OUT = 0.6
private const val LOOP = 4.075
private val HEX = "0123456789abcdef".toCharArray()

private fun clamp01(x: Double) = if (x < 0) 0.0 else if (x > 1) 1.0 else x
private fun clampv(x: Double, a: Double, b: Double) = if (x < a) a else if (x > b) b else x
private fun ss(x: Double): Double { val c = clamp01(x); return c * c * (3 - 2 * c) }

// Minimal path builder for the M/C/L/V/H/Z (absolute) commands used by the symbol.
private fun makePath(d: String): Path {
  val p = Path()
  var cur = floatArrayOf(0f, 0f)
  var i = 0
  fun readNums(): List<Float> {
    val out = ArrayList<Float>()
    var tok = StringBuilder()
    while (i < d.length) {
      val ch = d[i]
      if (ch.isDigit() || ch == '.' || ch == 'e' || ch == 'E' ||
        (ch == '-' && (tok.isEmpty() || tok.last() == 'e' || tok.last() == 'E'))) {
        tok.append(ch); i++
      } else if (ch == '-') {
        if (tok.isNotEmpty()) { out.add(tok.toString().toFloat()); tok = StringBuilder() }
        tok.append(ch); i++
      } else if (ch == ' ' || ch == ',') {
        if (tok.isNotEmpty()) { out.add(tok.toString().toFloat()); tok = StringBuilder() }
        i++
      } else break
    }
    if (tok.isNotEmpty()) out.add(tok.toString().toFloat())
    return out
  }
  while (i < d.length) {
    val cmd = d[i]; i++
    val n = readNums()
    when (cmd) {
      'M' -> { cur = floatArrayOf(n[0], n[1]); p.moveTo(cur[0], cur[1]) }
      'L' -> { cur = floatArrayOf(n[0], n[1]); p.lineTo(cur[0], cur[1]) }
      'H' -> { cur = floatArrayOf(n[0], cur[1]); p.lineTo(cur[0], cur[1]) }
      'V' -> { cur = floatArrayOf(cur[0], n[0]); p.lineTo(cur[0], cur[1]) }
      'C' -> { var k = 0; while (k + 5 < n.size) {
        p.cubicTo(n[k], n[k + 1], n[k + 2], n[k + 3], n[k + 4], n[k + 5]); cur = floatArrayOf(n[k + 4], n[k + 5]); k += 6 } }
      'Z', 'z' -> p.close()
    }
  }
  return p
}

private val ringPath = makePath(RING_D)
private val swirlPath = makePath(SWIRL_D)
private val ringPM = PathMeasure(ringPath, false)
private val swirlPM = PathMeasure(swirlPath, false)

private fun pointOnLine(L: Float): FloatArray {
  val pos = FloatArray(2)
  if (L < LR) ringPM.getPosTan(L.coerceIn(0f, LR), pos, null)
  else swirlPM.getPosTan((L - LR).coerceIn(0f, LS), pos, null)
  return pos
}

private class Cell(
  val x: Float, val y: Float, val d: Float, val a0: Float,
  var f: Double = 0.0, var tx: Float = 0f, var ty: Float = 0f, var rf: Float = 0f,
  var dl: Double = 0.0, var rot: Double = 0.0, var R: Double = 0.0, var stick: Boolean = false,
)

private class Layout(val w: Int, val h: Int) {
  var bare = false; var pad = 0f
  var cols = 0; var rows = 0; var n = 0
  var cw = 0f; var ch = 0f; var fs = 0f
  var dsize = 0f; var s = 1f; var cx = 0f; var cy = 0f
  var cells = emptyList<Cell>()
}

private fun seededNoise(count: Int): DoubleArray {
  var a = 99
  fun next(): Double {
    a += 0x6d2b79f5.toInt()
    var t = (a xor (a ushr 15)) * (1 or a)
    t = (t + ((t xor (t ushr 7)) * (61 or t))) xor t
    return ((t xor (t ushr 14)).toLong() and 0xffffffffL).toDouble() / 4294967296.0
  }
  return DoubleArray(count) { next() }
}

private fun computeLayout(w: Int, h: Int): Layout {
  val L = Layout(w, h)
  val m = min(w, h).toDouble()
  L.bare = m < 96
  L.pad = clampv(0.06 * m, 8.0, 30.0).toFloat()
  val gw = w - 2 * L.pad; val gh = h - 2 * L.pad
  var c = clampv(sqrt(gw * gh * 1.1 / 144.0), 12.0, 48.0)
  if ((gw / (c / 1.1)) * (gh / c) > 288) c = sqrt(gw * gh * 1.1 / 288.0)
  L.rows = maxOf(3, (gh / c).roundToInt())
  L.cols = maxOf(3, (gw / (c / 1.1)).roundToInt())
  L.n = if (L.bare) 0 else L.rows * L.cols
  L.cw = gw / L.cols; L.ch = gh / L.rows
  L.fs = 0.68f * min(L.cw, L.ch)
  L.dsize = if (L.bare) (0.72 * m).toFloat() else clampv(0.4 * m, 40.0, 220.0).toFloat()
  L.s = L.dsize / 48f
  L.cx = w / 2f - 1.87f * L.s; L.cy = h / 2f - 5.41f * L.s
  if (L.bare) return L

  val cells = ArrayList<Cell>(L.n)
  for (r in 0 until L.rows) for (col in 0 until L.cols) {
    val x = L.pad + L.cw * (col + 0.5f)
    val y = L.pad + L.ch * (r + 0.5f)
    cells.add(Cell(x, y, hypot(x - L.cx, y - L.cy), atan2(y - L.cy, x - L.cx)))
  }
  val noise = seededNoise(L.n)
  val order = (0 until L.n).sortedBy { cells[it].d + noise[it] * L.cw * 0.7 }
  order.forEachIndexed { rank, idx ->
    val f = (rank + 0.5) / L.n
    val lp = (f * LT).toFloat()
    val p = pointOnLine(lp)
    val tx = (p[0] - CX) * L.s; val ty = (p[1] - CY) * L.s
    var dl = (atan2(ty.toDouble(), tx.toDouble()) - cells[idx].a0) % (2 * Math.PI)
    if (dl < 0) dl += 2 * Math.PI
    if (dl < 0.6 * Math.PI) dl += 2 * Math.PI
    val a = pointOnLine(maxOf(0f, lp - 0.4f)); val b = pointOnLine(min(LT, lp + 0.4f))
    var rot = atan2((b[1] - a[1]).toDouble(), (b[0] - a[0]).toDouble())
    if (cos(rot) < 0) rot += Math.PI
    val R = rot + 2 * Math.PI * Math.round((0.6 * dl - rot) / (2 * Math.PI))
    cells[idx].f = f; cells[idx].tx = tx; cells[idx].ty = ty; cells[idx].rf = hypot(tx, ty)
    cells[idx].dl = dl; cells[idx].rot = rot; cells[idx].R = R; cells[idx].stick = rank % 2 == 0
  }
  L.cells = cells
  return L
}

private fun keyFor(k: Int, n: Int): Pair<CharArray, BooleanArray> {
  var a = k * 7919 + 13
  fun next(): Double {
    a += 0x6d2b79f5.toInt()
    var t = (a xor (a ushr 15)) * (1 or a)
    t = (t + ((t xor (t ushr 7)) * (61 or t))) xor t
    return ((t xor (t ushr 14)).toLong() and 0xffffffffL).toDouble() / 4294967296.0
  }
  val cnt = maxOf(1, n)
  val ch = CharArray(cnt); val dim = BooleanArray(cnt)
  for (idx in 0 until cnt) { ch[idx] = HEX[(next() * 16).toInt() and 15]; dim[idx] = next() < 0.14 }
  return ch to dim
}

private fun mix(a: Int, b: Int, t: Double): Int {
  val r = (Color.red(a) + (Color.red(b) - Color.red(a)) * t).roundToInt()
  val g = (Color.green(a) + (Color.green(b) - Color.green(a)) * t).roundToInt()
  val bl = (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t).roundToInt()
  return Color.rgb(r.coerceIn(0, 255), g.coerceIn(0, 255), bl.coerceIn(0, 255))
}

// The custom drawing view.
private class FrameParams(
  val t: Double, val k: Int, val charMul: Double = 1.0,
  val wOverride: Double? = null, val pOverride: Double? = null,
  val fire: Boolean = false, val frozen: Boolean = false,
)

// The custom drawing view.
internal class LoaderCanvasView(context: Context) : View(context) {
  var fgColor = Color.WHITE
  var surfaceColor = Color.parseColor("#0C0C0E")
  var phaseStr = "resolving"
  var onFinished: () -> Unit = {}
  private var layout: Layout? = null
  private var tSeconds = 0.0
  private var lastNanos = 0L
  private var lastPhase = "resolving"
  private var phaseStartT: Double? = null
  private var fired = false
  private val glyphPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    typeface = Typeface.MONOSPACE; textAlign = Paint.Align.CENTER
  }
  private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND
  }
  private val leadPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE; strokeCap = Paint.Cap.BUTT
  }
  private val imprintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    typeface = Typeface.MONOSPACE; textAlign = Paint.Align.CENTER
    xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_ATOP)
  }
  private val matrix = Matrix()
  private val seg = Path()

  private fun reduced(): Boolean =
    Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

  private fun ensureLayout() {
    val l = layout
    if (l == null || l.w != width || l.h != height) layout = computeLayout(width, height)
  }

  // Draw a single hex glyph centred on (x,y), rotated by `rot`, scaled by `scale`.
  private fun glyph(canvas: Canvas, p: Paint, ch: Char, x: Float, y: Float, rot: Double, scale: Float) {
    canvas.save()
    canvas.translate(x, y)
    if (rot != 0.0) canvas.rotate(Math.toDegrees(rot).toFloat())
    if (scale != 1f) canvas.scale(scale, scale)
    val dy = -(p.ascent() + p.descent()) / 2f
    canvas.drawText(ch.toString(), 0f, dy, p)
    canvas.restore()
  }

  // Append the drawn portion of the whole line (ring+swirl) between unit distances a..b.
  private fun buildLine(a: Double, b: Double): Path {
    seg.reset()
    if (b - a < 0.02) return seg
    val r0 = min(a, LR.toDouble()); val r1 = min(b, LR.toDouble())
    if (r1 > r0) { val tmp = Path(); ringPM.getSegment(r0.toFloat(), r1.toFloat(), tmp, true); seg.addPath(tmp) }
    val s0 = maxOf(0.0, a - LR); val s1 = maxOf(0.0, b - LR)
    if (s1 > s0) { val tmp = Path(); swirlPM.getSegment(s0.toFloat(), s1.toFloat(), tmp, true); seg.addPath(tmp) }
    seg.transform(matrix)
    return seg
  }

  // Maps raw elapsed T + phase to what to draw, implementing the spec's endings.
  private fun frameParams(T: Double): FrameParams {
    val phase = phaseStr
    if (phase != lastPhase) {
      lastPhase = phase
      if (phase == "resolving") { phaseStartT = null; fired = false }
      else if (phaseStartT == null) phaseStartT = T
    }
    val ps = phaseStartT
    if (phase == "resolving" || ps == null) {
      val k = Math.floor(T / LOOP).toInt(); return FrameParams(T - k * LOOP, k)
    }
    val k0 = Math.floor(ps / LOOP).toInt(); val t0 = ps - k0 * LOOP
    if (phase == "resolved") {
      val tDone: Double; val kFinal: Int
      if (t0 < DONE) { tDone = k0 * LOOP + DONE; kFinal = k0 }
      else if (t0 < WIPE) { tDone = ps; kFinal = k0 }
      else { tDone = (k0 + 1) * LOOP + DONE; kFinal = k0 + 1 }
      val tEff = ps + 2.5 * (T - ps)
      if (tEff >= tDone) return FrameParams(DONE, kFinal, fire = true, frozen = true)
      val k = Math.floor(tEff / LOOP).toInt(); return FrameParams(tEff - k * LOOP, k)
    }
    // failed: wipe whatever line is drawn (0.45s) and fade all characters (0.2s).
    val p = T - ps
    val charMul = 1 - clamp01(p / 0.2)
    val P0 = clamp01((t0 - REST - FLY) / SPREAD) * LT
    val w0 = ss(clampv((t0 - WIPE) / (0.75 * OUT), 0.0, 1.0)) * LT
    val wVis = w0 + (P0 - w0) * ss(clamp01(p / 0.45))
    return FrameParams(t0, k0, charMul, wVis, P0, fire = p >= 0.45, frozen = p >= 0.45)
  }

  private fun fireOnce() { if (fired) return; fired = true; post { onFinished() } }

  override fun onDraw(canvas: Canvas) {
    ensureLayout()
    val L = layout ?: return
    if (reduced()) {
      drawFrame(canvas, L, REST + FLY + 0.45 * SPREAD, 0, 1.0, null, null)
      if (phaseStr != "resolving") fireOnce()
      return
    }
    val now = System.nanoTime()
    if (lastNanos == 0L) lastNanos = now
    val dt = min((now - lastNanos) / 1e9, 0.1)
    lastNanos = now
    tSeconds += dt
    val fp = frameParams(tSeconds)
    if (fp.fire) fireOnce()
    drawFrame(canvas, L, fp.t, fp.k, fp.charMul, fp.wOverride, fp.pOverride)
    if (isShown && !(fp.frozen && fired)) postInvalidateOnAnimation()
  }

  private fun drawFrame(canvas: Canvas, L: Layout, t: Double, k: Int,
                        charMul: Double = 1.0, wOverride: Double? = null, pOverride: Double? = null) {
    val key = keyFor(k, L.n)
    val fg = fgColor
    val dimColor = mix(fg, surfaceColor, 0.45)
    matrix.reset()
    matrix.postTranslate(-CX, -CY)
    matrix.postScale(L.s, L.s)
    matrix.postTranslate(L.cx, L.cy)

    val P = pOverride ?: (clamp01((t - REST - FLY) / SPREAD) * LT)
    val w = wOverride ?: (ss(clampv((t - WIPE) / (0.75 * OUT), 0.0, 1.0)) * LT)
    val pulse = if (pOverride == null) 1 + 0.05 * sin(Math.PI * clamp01((t - DONE) / 0.2)) else 1.0
    val QF = (1.35 * SW * L.s).toFloat()

    // 1) Characters in flight / grid.
    glyphPaint.textSize = L.fs
    if (!L.bare) for (i in 0 until L.n) {
      val cell = L.cells[i]
      val startI = REST + cell.f * SPREAD
      val tau = t - startI
      if (tau >= FLY) continue
      if (tau <= 0) {
        val pre = clampv((tau + 0.2) / 0.2, 0.0, 1.0)
        val j = 0.05 * L.fs * pre * pre
        val ox = (sin(47 * (k * LOOP + t) + i) * j).toFloat()
        val oy = (cos(53 * (k * LOOP + t) + 2 * i) * j).toFloat()
        glyphPaint.color = if (key.second[i]) dimColor else fg
        glyphPaint.alpha = (charMul * 255).roundToInt().coerceIn(0, 255)
        glyph(canvas, glyphPaint, key.first[i], cell.x + ox, cell.y + oy, 0.0, 1f)
      } else {
        val v = clamp01(tau / FF)
        val g = ss(v)
        val r = cell.d + (cell.rf - cell.d) * ss(clamp01(v / 0.78))
        val theta = cell.a0 + cell.dl * g
        val px = (L.cx + r * cos(theta)).toFloat(); val py = (L.cy + r * sin(theta)).toFloat()
        val scale = (1 + (QF / L.fs - 1) * ss(clamp01(v / 0.85))).toFloat()
        val spin = cell.R * g
        val base = if (key.second[i]) dimColor else fg
        glyphPaint.color = mix(base, fg, v)
        val op = (if (cell.stick) 1.0 else 1 - 0.7 * ss(clamp01((v - 0.5) / 0.5))) * charMul
        glyphPaint.alpha = (op * 255).roundToInt().coerceIn(0, 255)
        glyph(canvas, glyphPaint, key.first[i], px, py, spin, scale)
      }
    }

    // 2) Lead track ahead of the tip.
    val strength = clampv((t - REST - FF) / 0.15, 0.0, 1.0) * (1 - clampv((t - DONE + 0.05) / 0.05, 0.0, 1.0))
    if (strength > 0 && !L.bare && pOverride == null) {
      val span = LT * (LEAD / SPREAD + 0.03)
      leadPaint.color = fg
      leadPaint.strokeWidth = SW * L.s
      for (nSeg in 1..4) {
        val e = min(LT.toDouble(), P + span * nSeg / 4)
        val path = buildLine(P, e)
        leadPaint.alpha = (0.07 * strength * 255).roundToInt().coerceIn(0, 255)
        canvas.drawPath(Path(path), leadPaint)
      }
    }

    // 3) Line + 4) imprints, scaled by pulse about C.
    canvas.save()
    canvas.scale(pulse.toFloat(), pulse.toFloat(), L.cx, L.cy)
    val line = Path(buildLine(w, P))
    val bounds = android.graphics.RectF()
    line.computeBounds(bounds, true)
    bounds.inset(-SW * L.s * 2, -SW * L.s * 2)
    val layer = canvas.saveLayer(bounds, null)
    strokePaint.color = fg; strokePaint.alpha = 255; strokePaint.strokeWidth = SW * L.s
    canvas.drawPath(line, strokePaint)
    if (!L.bare) {
      imprintPaint.textSize = QF; imprintPaint.color = surfaceColor
      for (i in 0 until L.n) {
        val cell = L.cells[i]
        if (!cell.stick) continue
        val startI = REST + cell.f * SPREAD
        val a = clampv((t - startI - FLY) / 0.03 + 1, 0.0, 1.0)
        if (a <= 0) continue
        imprintPaint.alpha = (a * (if (key.second[i]) 0.85 else 0.55) * 255).roundToInt().coerceIn(0, 255)
        glyph(canvas, imprintPaint, key.first[i], L.cx + cell.tx, L.cy + cell.ty, cell.rot, 1f)
      }
    }
    canvas.restoreToCount(layer)
    canvas.restore()

    // 5) Next key types in during the reset.
    if (t > WIPE && !L.bare && pOverride == null) {
      val next = keyFor(k + 1, L.n)
      glyphPaint.textSize = L.fs
      for (i in 0 until L.n) {
        val q = (t - WIPE - (i.toDouble() / L.n) * (OUT - 0.175)) / 0.15
        if (q <= 0) continue
        val cell = L.cells[i]
        val ch = if (q < 1) HEX[(i * 7 + (t * 24).toInt()) and 15] else next.first[i]
        glyphPaint.color = if (next.second[i]) dimColor else fg
        glyphPaint.alpha = (clamp01(q) * 255).roundToInt().coerceIn(0, 255)
        glyph(canvas, glyphPaint, ch, cell.x, cell.y, 0.0, 1f)
      }
    }
  }

  override fun onVisibilityChanged(changedView: View, visibility: Int) {
    super.onVisibilityChanged(changedView, visibility)
    if (visibility == VISIBLE) { lastNanos = 0L; postInvalidateOnAnimation() }
  }
}

class KeynameVacuumLoaderView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onFinished by EventDispatcher()
  private val canvasView = LoaderCanvasView(context)

  init {
    canvasView.layoutParams =
      ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    canvasView.onFinished = { onFinished(mapOf()) }
    addView(canvasView)
  }

  fun setPhase(v: String) { canvasView.phaseStr = v; canvasView.invalidate() }
  fun setForeground(hex: String) { canvasView.fgColor = parseColor(hex); canvasView.invalidate() }
  fun setSurface(hex: String) { canvasView.surfaceColor = parseColor(hex); canvasView.invalidate() }

  private fun parseColor(hex: String): Int =
    try { Color.parseColor(if (hex.startsWith("#")) hex else "#$hex") } catch (e: Exception) { Color.WHITE }
}
