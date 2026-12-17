package expo.modules.ocr

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.provider.Settings
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.security.MessageDigest
import java.text.Normalizer
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

// Keyname morph avatar — native Android port of keyname-avatar-morph-spec, mirror
// of the iOS KeynameMorphAvatar.swift. The avatar-v1 seal glides into the next
// name's seal on every change. Classic View + onDraw + postInvalidateOnAnimation.

private fun clamp01(x: Double) = if (x < 0) 0.0 else if (x > 1) 1.0 else x
private fun outE(x: Double): Double { val k = 1 - clamp01(x); return 1 - k * k * k }
private fun ssE(x: Double): Double { val c = clamp01(x); return c * c * (3 - 2 * c) }
private fun inoutE(x: Double): Double { val c = clamp01(x); return if (c < 0.5) 4 * c * c * c else 1 - (-2 * c + 2).pow(3) / 2 }

// avatar-v1 parameters for a name (same byte map as the TS/Swift core).
private class AvParams(name: String) {
  val hue1: Double; val hue2: Double; val angle: Double
  val petals: Int; val kind: Int
  val d: Float; val l: Float; val w: Float; val skew: Float; val rot: Float
  val ring: BooleanArray; val sealCount: Int; val sealPhase: Double
  val top: DoubleArray; val bottom: DoubleArray // RGB 0..255

  init {
    val canon = Normalizer.normalize(name.trim(), Normalizer.Form.NFC).lowercase(Locale.ROOT)
    val digest = MessageDigest.getInstance("SHA-256").digest("avatar-v1:$canon".toByteArray(Charsets.UTF_8))
    val b = IntArray(32) { digest[it].toInt() and 0xff }
    hue1 = ((b[0] shl 8) or b[1]) / 65536.0 * 360.0
    hue2 = hue1 + intArrayOf(35, 60, -35, -60, 90, -90)[b[2] % 6]
    angle = (b[3] % 8) * 45.0
    petals = 3 + b[4] % 6
    kind = b[5] % 3
    val dist = 13 + b[6] % 9
    val length = min(38 - dist, 14 + b[7] % 9)
    d = dist.toFloat(); l = length.toFloat()
    w = if (kind == 1) l else (6 + b[8] % 8).toFloat()
    skew = intArrayOf(0, 0, 24, -24, 40, -40)[b[9] % 6].toFloat()
    rot = (b[10] % 8) * (360f / petals / 8f)
    ring = BooleanArray(32) { ((b[12 + (it shr 3)] shr (it and 7)) and 1) == 1 }
    sealCount = 9 + b[17] % 8
    sealPhase = (b[18] % 8) * (PI / 4)
    top = oklch(0.78, 0.15, hue1)
    bottom = oklch(0.60, 0.19, hue2)
  }

  private fun oklch(L: Double, C: Double, hDeg: Double): DoubleArray {
    val h = Math.toRadians(hDeg)
    val a = C * cos(h); val bb = C * sin(h)
    val l3 = (L + 0.3963377774 * a + 0.2158037573 * bb).pow(3)
    val m = (L - 0.1055613458 * a - 0.0638541728 * bb).pow(3)
    val s = (L - 0.0894841775 * a - 1.291485548 * bb).pow(3)
    fun enc(x: Double): Double {
      val cc = x.coerceIn(0.0, 1.0)
      val v = if (cc <= 0.0031308) 12.92 * cc else 1.055 * cc.pow(1 / 2.4) - 0.055
      return v * 255
    }
    return doubleArrayOf(
      enc(4.0767416621 * l3 - 3.3077115913 * m + 0.2309699292 * s),
      enc(-1.2684380046 * l3 + 2.6097574011 * m - 0.3413193965 * s),
      enc(-0.0041960863 * l3 - 0.7034186147 * m + 1.707614701 * s),
    )
  }
}

private const val MR_RADIUS = 41.5f
private fun ringArcs(ring: BooleanArray): List<Pair<Float, Float>> {
  val n = ring.size
  fun on(i: Int) = ring[((i % n) + n) % n]
  val s = (0 until n).firstOrNull { on(it) && !on(it - 1) } ?: return emptyList()
  val step = 360f / n
  val pad = Math.toDegrees((1.6 / 2.0 + 0.9) / MR_RADIUS).toFloat()
  val arcs = mutableListOf<Pair<Float, Float>>()
  var i = 0
  while (i < n) {
    if (!on(s + i)) { i++; continue }
    var len = 1
    while (i + len < n && on(s + i + len)) len++
    arcs += Pair((s + i) * step + pad, (s + i + len) * step - pad)
    i += len
  }
  return arcs
}

private class MSet(val v: AvParams, var p: Double, var m: Double, var live: Boolean) {
  var a = 1.0; var spin = 0.0
}

private class MState {
  var name = ""
  var top = doubleArrayOf(255.0, 255.0, 255.0)
  var bottom = doubleArrayOf(255.0, 255.0, 255.0)
  var ang = 0.0
  val sets = ArrayList<MSet>()
  var t = 0.0
  var come = 0.0
  var lastNanos = 0L
  var phase = "idle"
  var rt = 0.0
  var lt = 0.0
  // Petal + ring rotation that eases to the STATIC avatar's orientation during the
  // landing, so the hand-off to the profile/card seal has no petal snap (petals
  // settle to the nearest 360/petals — petal-fold symmetry; the unique ring to the
  // nearest full turn). See the Swift twin.
  var petalRot = 0.0
  var ringRot = 0.0
  private var pRot0 = 0.0; private var pRotT = 0.0; private var rRot0 = 0.0; private var rRotT = 0.0

  fun applyPhase(p: String) {
    if (p == phase) return
    if (p == "resolving") rt = 0.0
    if (p == "landing") {
      lt = 0.0
      pRot0 = 6 * t
      rRot0 = -3.75 * t
      val sym = 360.0 / maxOf(1, sets.lastOrNull()?.v?.petals ?: 6)
      pRotT = Math.round(pRot0 / sym) * sym
      rRotT = Math.round(rRot0 / 360.0) * 360.0
    }
    if (p == "idle") { rt = 0.0; lt = 0.0 }
    phase = p
  }

  fun update(newName: String) {
    if (newName == name) return
    val v = AvParams(newName); name = newName
    if (sets.isEmpty()) {
      top = v.top.copyOf(); bottom = v.bottom.copyOf(); ang = v.angle
      sets.add(MSet(v, 0.0, 1.0, true))
    } else {
      for (s in sets) s.live = false
      sets.add(MSet(v, 0.1, 0.0, true))
      if (sets.size > 4) sets.removeAt(0)
    }
  }

  fun step(dtRaw: Double) {
    val dt = min(dtRaw, 0.05)
    if (phase == "resolving") rt += dt
    if (phase == "landing") lt += dt
    val d = if (phase == "landing") inoutE(clamp01(lt / 0.75)) else 0.0
    val rate = 1 + 8 * ssE(clamp01(rt / 0.6)) * (1 - d)
    t += dt * rate
    if (phase == "landing") {
      petalRot = pRot0 + (pRotT - pRot0) * d
      ringRot = rRot0 + (rRotT - rRot0) * d
    } else {
      petalRot = 6 * t
      ringRot = -3.75 * t
    }
    come = min(1.0, come + dt / 0.5)
    val live = sets.lastOrNull() ?: return
    val k = 1 - exp(-9 * dt)
    for (c in 0..2) {
      top[c] += (live.v.top[c] - top[c]) * k
      bottom[c] += (live.v.bottom[c] - bottom[c]) * k
    }
    val delta = ((live.v.angle - ang) % 360 + 540) % 360 - 180
    ang += delta * k
    for (s in sets) {
      if (s.live) { s.p = min(1.0, s.p + dt / 0.75); s.m = min(1.0, s.m + dt / 0.3) }
      else { s.a = maxOf(0.0, s.a - dt / 0.3); s.spin += 140 * dt }
    }
    sets.removeAll { !it.live && it.a == 0.0 }
  }
}

internal class MorphCanvasView(context: Context) : View(context) {
  private val state = MState()
  var pendingName = ""
  var pendingPhase = "idle"
  private val matrix = Matrix()
  private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND
  }
  private val outlinePath = Path()
  private val petalRect = RectF()

  private fun reduced(): Boolean =
    Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

  override fun onDraw(canvas: Canvas) {
    state.update(pendingName)
    state.applyPhase(pendingPhase)
    if (reduced()) {
      state.come = 1.0; state.t = 0.0
      for (s in state.sets) { if (!s.live) s.a = 0.0; s.p = 1.0; s.m = 1.0 }
      state.sets.removeAll { !it.live && it.a == 0.0 }
    } else {
      val now = System.nanoTime()
      if (state.lastNanos == 0L) state.lastNanos = now
      val dt = (now - state.lastNanos) / 1e9
      state.lastNanos = now
      state.step(dt)
    }
    drawMorph(canvas)
    if (isShown && !reduced()) postInvalidateOnAnimation()
  }

  private fun col(rgb: DoubleArray): Int = Color.rgb(
    rgb[0].roundToInt().coerceIn(0, 255), rgb[1].roundToInt().coerceIn(0, 255), rgb[2].roundToInt().coerceIn(0, 255),
  )

  private fun buildOutline() {
    outlinePath.reset()
    val live = state.sets.lastOrNull() ?: return
    val w = ssE(live.m)
    val gone = state.sets.filter { !it.live }.sumOf { it.a }
    fun weight(s: MSet): Double = if (s.live) (if (gone > 0) w else 1.0) else (if (gone > 0) (1 - w) * s.a / gone else 0.0)
    val n = 192
    for (i in 0 until n) {
      val th = i.toDouble() / n * 2 * PI
      var r = 47.0
      for (s in state.sets) r += 2.2 * weight(s) * cos(s.v.sealCount * th + s.v.sealPhase)
      val x = (50 + r * sin(th)).toFloat(); val y = (50 - r * cos(th)).toFloat()
      if (i == 0) outlinePath.moveTo(x, y) else outlinePath.lineTo(x, y)
    }
    outlinePath.close()
  }

  private fun drawMorph(canvas: Canvas) {
    val live = state.sets.lastOrNull() ?: return
    val size = min(width, height).toFloat()
    if (size <= 0) return
    val full = size >= 48
    val come = state.come
    val bump = if (state.sets.size > 1) 0.06 * sin(PI * live.m) else 0.0
    val z = (0.8 + 0.2 * outE(come)) * (1 + bump)
    val alpha = min(1.0, come / 0.4)
    val t = state.t

    canvas.save()
    canvas.scale(size / 100f, size / 100f)
    // whole-avatar opacity (one layer) + scale about centre
    val layer = canvas.saveLayerAlpha(null, (alpha * 255).roundToInt().coerceIn(0, 255))
    canvas.scale(z.toFloat(), z.toFloat(), 50f, 50f)

    buildOutline()

    // 1) background gradient + 2) sheen, clipped to the outline.
    canvas.save()
    canvas.clipPath(outlinePath)
    val a = Math.toRadians(state.ang)
    fillPaint.shader = LinearGradient(
      (50 + 50 * sin(a)).toFloat(), (50 - 50 * cos(a)).toFloat(),
      (50 - 50 * sin(a)).toFloat(), (50 + 50 * cos(a)).toFloat(),
      col(state.top), col(state.bottom), Shader.TileMode.CLAMP,
    )
    canvas.drawRect(0f, 0f, 100f, 100f, fillPaint)
    fillPaint.shader = RadialGradient(
      30f, 22f, 80f,
      intArrayOf(Color.argb(87, 255, 255, 255), Color.argb(0, 255, 255, 255)),
      floatArrayOf(0f, 0.55f), Shader.TileMode.CLAMP,
    )
    canvas.drawRect(0f, 0f, 100f, 100f, fillPaint)
    fillPaint.shader = null
    canvas.restore()

    // 3) petals.
    for (s in state.sets) drawPetals(canvas, s, state.petalRot, full)

    // 4) ring.
    if (full) for (s in state.sets) drawRing(canvas, s, state.ringRot)

    // 5) glow.
    val glow = 0.6 + 0.4 * outE(come)
    val gr = (15 * glow * (1 + 0.05 * sin(1.7 * t))).toFloat()
    fillPaint.shader = RadialGradient(
      50f, 50f, gr,
      intArrayOf(Color.argb(242, 255, 255, 255), Color.argb(179, 255, 255, 255), Color.argb(0, 255, 255, 255)),
      floatArrayOf(0f, 0.4f, 1f), Shader.TileMode.CLAMP,
    )
    canvas.drawCircle(50f, 50f, gr, fillPaint)
    fillPaint.shader = null

    // 6) vignette + 7) outline stroke.
    fillPaint.shader = RadialGradient(
      50f, 50f, 50f,
      intArrayOf(Color.argb(0, 0, 0, 0), Color.argb(0, 0, 0, 0), Color.argb(31, 0, 0, 0)),
      floatArrayOf(0f, 0.68f, 1f), Shader.TileMode.CLAMP,
    )
    canvas.drawPath(outlinePath, fillPaint)
    fillPaint.shader = null
    strokePaint.color = Color.argb(51, 255, 255, 255); strokePaint.strokeWidth = 0.8f
    canvas.drawPath(outlinePath, strokePaint)

    canvas.restoreToCount(layer)
    canvas.restore()
  }

  private fun drawPetals(canvas: Canvas, s: MSet, rot: Double, full: Boolean) {
    val v = s.v
    for (i in 0 until v.petals) {
      val q = outE((s.p - 0.12 - 0.05 * i) / 0.5)
      if (q == 0.0 || s.a == 0.0) continue
      val turn = v.rot + i * 360.0 / v.petals - 80 * (1 - q) + s.spin + rot
      val pScale = (q * (0.7 + 0.3 * s.a) * (if (full) 0.84 else 1.0)).toFloat()
      val fillOp = ((0.2 + 0.6 / v.petals) * q * s.a * 255).roundToInt().coerceIn(0, 255)
      val strokeOp = (0.4 * q * s.a * 255).roundToInt().coerceIn(0, 255)
      val cy = 50f - v.d
      petalRect.set(50f - v.w, cy - v.l, 50f + v.w, cy + v.l)
      val corner = min(v.w, v.l) * 0.55f
      canvas.save()
      canvas.rotate(turn.toFloat(), 50f, 50f)
      canvas.scale(pScale, pScale, 50f, 50f)
      canvas.rotate(v.skew, 50f, cy)
      fillPaint.color = Color.argb(fillOp, 255, 255, 255)
      strokePaint.color = Color.argb(strokeOp, 255, 255, 255); strokePaint.strokeWidth = 0.6f
      if (v.kind == 2) {
        canvas.drawRoundRect(petalRect, corner, corner, fillPaint)
        canvas.drawRoundRect(petalRect, corner, corner, strokePaint)
      } else {
        canvas.drawOval(petalRect, fillPaint)
        canvas.drawOval(petalRect, strokePaint)
      }
      canvas.restore()
    }
  }

  private val ringRect = RectF(50f - MR_RADIUS, 50f - MR_RADIUS, 50f + MR_RADIUS, 50f + MR_RADIUS)
  private fun drawRing(canvas: Canvas, s: MSet, rot: Double) {
    val q = outE((s.p - 0.4) / 0.55)
    if (q == 0.0 || s.a == 0.0) return
    val turn = (rot - 0.5 * s.spin).toFloat()
    strokePaint.color = Color.argb((0.8 * s.a * 255).roundToInt().coerceIn(0, 255), 255, 255, 255)
    strokePaint.strokeWidth = 1.6f
    canvas.save()
    canvas.rotate(turn, 50f, 50f)
    for ((a0, a1) in ringArcs(s.v.ring)) {
      val sweep = (a1 - a0) * q.toFloat()
      canvas.drawArc(ringRect, a0 - 90f, sweep, false, strokePaint)
    }
    canvas.restore()
  }
}

class KeynameMorphView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val canvasView = MorphCanvasView(context)
  init {
    canvasView.layoutParams =
      ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    addView(canvasView)
  }
  fun setName(v: String) { canvasView.pendingName = v; canvasView.invalidate() }
  fun setPhase(v: String) { canvasView.pendingPhase = v; canvasView.invalidate() }
}
