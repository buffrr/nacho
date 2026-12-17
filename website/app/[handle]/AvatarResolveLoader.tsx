"use client";

import { useEffect, useRef } from "react";
import {
  avatarDigest,
  avatarParams,
  ringArcs,
  oklchToRgb,
  sealPoints,
  RING_RADIUS,
  RING_WIDTH,
  type AvatarParams,
} from "@/lib/keynameAvatar";

// The resolve loader IS the keyname's own avatar (avatar-v1): it opens large in
// the middle of the screen and turns — petals one way, the ring's dashes the
// other, the centre breathing — faster while the name is being resolved, then
// drops into the avatar's place on the profile (with a small settle bounce) as
// the profile comes up around it. One continuous seal, no cut: the profile's
// header seal is the identical picture, so the hand-off is invisible. This is
// the web counterpart of the hero's lookup animation (app/homeAnim.ts).
//
// The avatar is drawn to EXACTLY match lib/keynameAvatar's SVG. While turning,
// the petals and ring are offset; by the end of the drop both settle back onto
// the static orientation (petals to a whole 360/petals, the ring to a whole
// 360), so the frame we hand off is pixel-identical to the static <img> seal.

const GROW_MS = 520; // the avatar opens to its loader size
const FLOOR_MS = 240; // minimum turn past the grow, so a cached/instant answer still reads
const DROP_MS = 760; // the drop into the profile
const SETTLE_MS = 320; // the small bounce as it lands
const FADE_MS = 440; // not-found / error: a plain fade, no drop target to land on

// Turn rates (deg/sec per unit of `rate`): petals clockwise, ring the other way
// and slower — matching the hero's identDraw (petals tm×4, ring tm×2.5, opposite),
// where `rate` winds from 1 up to 9 while resolving. So the turn tops out around
// 36°/s: a calm drift, not a spinner.
const PETAL_DPS = 6;
const RING_DPS = 3.75;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ss = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
// eased drop: cubic in/out
const inout = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2);

type Colors = { top: string; bottom: string };
const colorsOf = (p: AvatarParams): Colors => {
  const hex = (c: [number, number, number]) =>
    "#" + c.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  return { top: hex(oklchToRgb(0.78, 0.15, p.hue1)), bottom: hex(oklchToRgb(0.6, 0.19, p.hue2)) };
};

// Build the scalloped seal outline as a Path2D in the 0..100 box.
function sealPath(p: AvatarParams): Path2D {
  const path = new Path2D();
  sealPoints(p.sealCount, p.sealPhase).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
}

// Draw the avatar centred at (cx,cy) at `size` px: petals turned by `petalSpin`,
// ring by `ringSpin`, centre glow radius `glowR`. Mirrors keynameAvatarSvg's
// element order exactly (so the end-of-drop frame equals the static seal).
function drawAvatar(
  ctx: CanvasRenderingContext2D,
  p: AvatarParams,
  colors: Colors,
  seal: Path2D,
  arcs: Array<[number, number]>,
  cx: number,
  cy: number,
  size: number,
  petalSpin: number,
  ringSpin: number,
  glowR: number,
  alpha: number,
) {
  const D = Math.PI / 180;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 100, size / 100);

  // seal body — linear gradient top→bottom at the name's angle
  const a = p.angle * D;
  const sx = 50 * Math.sin(a);
  const sy = 50 * Math.cos(a);
  const g = ctx.createLinearGradient(50 + sx, 50 - sy, 50 - sx, 50 + sy);
  g.addColorStop(0, colors.top);
  g.addColorStop(1, colors.bottom);
  ctx.fillStyle = g;
  ctx.fill(seal);

  // sheen
  const sheen = ctx.createRadialGradient(30, 22, 0, 30, 22, 80);
  sheen.addColorStop(0, "rgba(255,255,255,0.34)");
  sheen.addColorStop(0.55, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fill(seal);

  // petals (group scaled 0.84 about centre), turned by petalSpin
  const op = 0.2 + 0.6 / p.petals;
  ctx.save();
  ctx.translate(50, 50);
  ctx.scale(0.84, 0.84);
  ctx.translate(-50, -50);
  for (let i = 0; i < p.petals; i++) {
    ctx.save();
    ctx.translate(50, 50);
    ctx.rotate((p.rot + (i * 360) / p.petals + petalSpin) * D);
    ctx.translate(-50, -50);
    ctx.translate(50, 50 - p.d);
    ctx.rotate(p.skew * D);
    ctx.translate(-50, -(50 - p.d));
    ctx.beginPath();
    if (p.kind === 2) {
      const x = 50 - p.w;
      const y = 50 - p.d - p.l;
      const w = 2 * p.w;
      const h = 2 * p.l;
      const r = Math.min(p.w, p.l) * 0.55;
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    } else {
      ctx.ellipse(50, 50 - p.d, p.w, p.l, 0, 0, 2 * Math.PI);
    }
    ctx.globalAlpha = alpha * op;
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // ring dashes — counter-rotating (drift the other way)
  ctx.save();
  ctx.translate(50, 50);
  ctx.rotate(ringSpin * D);
  ctx.translate(-50, -50);
  ctx.globalAlpha = alpha * 0.8;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = RING_WIDTH;
  ctx.lineCap = "round";
  for (const [a0, a1] of arcs) {
    ctx.beginPath();
    ctx.arc(50, 50, RING_RADIUS, a0 * D - Math.PI / 2, a1 * D - Math.PI / 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = alpha;

  // centre glow (breathing radius)
  const glow = ctx.createRadialGradient(50, 50, 0, 50, 50, glowR);
  glow.addColorStop(0, "rgba(255,255,255,0.95)");
  glow.addColorStop(0.4, "rgba(255,255,255,0.7)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(50, 50, glowR, 0, 2 * Math.PI);
  ctx.fill();

  // vignette + hairline outline
  const vig = ctx.createRadialGradient(50, 50, 0, 50, 50, 50);
  vig.addColorStop(0.68, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = vig;
  ctx.fill(seal);
  ctx.globalAlpha = alpha * 0.2;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 0.8;
  ctx.stroke(seal);

  ctx.restore();
}

export function AvatarResolveLoader({
  name,
  done,
  found,
  bg = "#F5F5F7",
  targetId = "profile-hero-avatar",
  onDropStart,
  onFinished,
}: {
  name: string;
  // The resolve has settled (found / notfound / error) — start the hand-off.
  done: boolean;
  // Whether there's a profile to drop into (found). Else a plain fade.
  found: boolean;
  bg?: string;
  // The element the avatar lands on (the profile's hidden header seal).
  targetId?: string;
  // Fires when the drop/fade begins — the host reveals the profile around it.
  onDropStart?: () => void;
  // Fires when the avatar has landed — the host swaps in the real header seal.
  onFinished?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const veilRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef(done);
  const foundRef = useRef(found);
  doneRef.current = done;
  foundRef.current = found;
  const dropStartedRef = useRef(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const p = avatarParams(avatarDigest(name));
    const colors = colorsOf(p);
    const seal = sealPath(p);
    const arcs = ringArcs(p.ring);
    const petalStep = 360 / p.petals; // petal-symmetric period

    const reduce =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let dpr = Math.min(window.devicePixelRatio || 1, 3);
    let W = 0;
    let H = 0;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
    };
    resize();
    window.addEventListener("resize", resize);

    const t0 = performance.now();
    let last = t0;
    let petalSpin = 0;
    let ringSpin = 0;
    // latched at drop/fade start
    let dropT0 = 0;
    let fade = false; // fade-out instead of drop (not found)
    let from = { x: W / 2, y: 0, s: 0 };
    let to = { x: W / 2, y: 0, s: 88 };
    let petalSpin0 = 0;
    let petalTarget = 0;
    let ringSpin0 = 0;
    let ringTarget = 0;
    let raf = 0;

    const loaderPose = () => {
      const s = Math.min(220, W * 0.46, H * 0.32);
      const y = Math.max(s / 2 + 72, Math.min(H * 0.4, 236));
      return { x: W / 2, y, s };
    };

    const targetRect = () => {
      const el = document.getElementById(targetId);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (!r.width) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width };
    };

    const frame = (now: number) => {
      const tau = Math.max(0, (now - t0) / 1000);
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const P1 = loaderPose();

      // Decide whether the hand-off can begin.
      if (!dropStartedRef.current && doneRef.current && tau >= (GROW_MS + FLOOR_MS) / 1000) {
        if (foundRef.current) {
          const tr = targetRect();
          if (tr) {
            dropStartedRef.current = true;
            dropT0 = now;
            fade = false;
            from = { ...P1 };
            to = tr;
            petalSpin0 = petalSpin;
            petalTarget = Math.round(petalSpin0 / petalStep) * petalStep; // land petal-symmetric
            ringSpin0 = ringSpin;
            ringTarget = Math.round(ringSpin0 / 360) * 360; // ring back to its exact base
            onDropStart?.();
          }
          // else: target not mounted yet — keep turning, retry next frame
        } else {
          dropStartedRef.current = true;
          dropT0 = now;
          fade = true;
          from = { ...P1 };
          onDropStart?.();
        }
      }

      let cx = P1.x;
      let cy = P1.y;
      let s = P1.s;
      let alpha = 1;
      let veilO = 1;
      let labelO = 0;
      // Glow breathes on real time.
      const glowR = 15 * (1 + 0.05 * Math.sin(tau * 1.7));

      if (!dropStartedRef.current) {
        // GROW + TURN. The avatar opens with a touch of overshoot; the turn winds
        // up (petals one way, ring the other) while resolving.
        const grow = reduce ? 1 : ss(clamp01(tau / (GROW_MS / 1000)));
        const over = 1 + 0.08 * Math.sin(Math.PI * grow) * (1 - grow);
        s = P1.s * (0.8 + 0.2 * grow) * over;
        alpha = reduce ? 1 : clamp01(tau / 0.22);
        const rate = 1 + 8 * ss(clamp01(tau / 0.6));
        if (!reduce) {
          petalSpin += PETAL_DPS * rate * dt;
          ringSpin -= RING_DPS * rate * dt;
        }
        labelO = reduce ? 1 : ss(clamp01((tau - 0.15) / 0.3));
      } else if (fade) {
        // NOT FOUND / ERROR: a plain fade — veil and avatar lift away together.
        const d = reduce ? 1 : clamp01((now - dropT0) / FADE_MS);
        veilO = 1 - ss(d);
        alpha = 1 - ss(d);
        labelO = 1 - ss(clamp01(d / 0.3));
        s = P1.s * (1 - 0.06 * ss(d));
        if (!reduce) {
          petalSpin += PETAL_DPS * (1 - d) * dt;
          ringSpin -= RING_DPS * (1 - d) * dt;
        }
        if (d >= 1 && !finishedRef.current) {
          finishedRef.current = true;
          onFinished?.();
        }
      } else {
        // DROP, then a small settle bounce. The veil clears so the profile shows
        // through; the avatar glides P1→P2 (tracking the seal, which rises in with
        // the content) and the turn settles onto the static orientation.
        const el = now - dropT0;
        const dRaw = reduce ? 1 : clamp01(el / DROP_MS);
        const d = inout(dRaw);
        to = targetRect() ?? to;
        cx = from.x + (to.x - from.x) * d;
        cy = from.y + (to.y - from.y) * d;
        petalSpin = petalSpin0 + (petalTarget - petalSpin0) * d;
        ringSpin = ringSpin0 + (ringTarget - ringSpin0) * d;
        // Landing bounce: once it arrives, a brief size swell that settles to 1.
        const settle = reduce ? 1 : clamp01((el - DROP_MS) / SETTLE_MS);
        const bounce = settle > 0 ? 1 + 0.055 * Math.sin(Math.PI * settle) : 1;
        s = (from.s + (to.s - from.s) * d) * bounce;
        veilO = 1 - ss(clamp01(dRaw / 0.85));
        labelO = 1 - ss(clamp01(dRaw / 0.22));
        alpha = 1;
        if (settle >= 1 && !finishedRef.current) {
          finishedRef.current = true;
          onFinished?.();
        }
      }

      drawAvatar(ctx, p, colors, seal, arcs, cx, cy, s, petalSpin, ringSpin, glowR, alpha);

      // The label, drawn on the canvas (no DOM element to flash at the top before
      // it's positioned). Sits under the loader avatar; the base text stays put
      // while the dots animate to its right, so there's no centring jitter.
      if (labelO > 0.001) {
        ctx.globalAlpha = labelO;
        ctx.fillStyle = "#6E6E73";
        ctx.font = "600 15px Inter, -apple-system, system-ui, sans-serif";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        const base = `${name} · Resolving`;
        const w = ctx.measureText(base).width;
        const x0 = P1.x - w / 2;
        const y = P1.y + P1.s / 2 + 30;
        ctx.fillText(base, x0, y);
        if (!reduce) ctx.fillText(".".repeat(Math.floor(tau * 3) % 4), x0 + w + 2, y);
        ctx.globalAlpha = 1;
      }

      if (veilRef.current) veilRef.current.style.opacity = String(veilO);

      if (!finishedRef.current) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return (
    <div role="status" aria-label={`Resolving ${name}`} style={{ position: "fixed", inset: 0, zIndex: 60, pointerEvents: "none" }}>
      <div ref={veilRef} style={{ position: "absolute", inset: 0, background: bg }} />
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0 }} />
    </div>
  );
}
