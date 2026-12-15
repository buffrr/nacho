"use client";

import { useEffect, useRef } from "react";

// The resolve-page loader: the keyname mark draws itself by "eating" a public
// key. A grid of hex characters swirls in against the draw direction and queues
// along the path just ahead of the tip, which swallows them as it advances; then
// the mark wipes and a new key types in. Ported from the key-vacuum concept.
//
// "Done well": when the resolution response has arrived (`done`), the loop stops
// restarting and the current draw is fast-forwarded to the mark-complete frame,
// then `onFinished` fires — so the mark finishes on screen (never a cut-off) and
// the page is revealed promptly instead of waiting out a full loop.

const RING =
  "M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z";
const SWIRL =
  "M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067";
const CX = 19.082,
  CY = 15.738; // ring centre in the mark's own units
const COLS = 8,
  ROWS = 16,
  N = COLS * ROWS,
  HEX = "0123456789abcdef";
const T_REST = 0.5,
  T_FLY = 1.5,
  T_LEAD = 0.32,
  T_SPREAD = 4,
  T_HOLD = 0.95,
  T_OUT = 1.2;
const F = T_FLY - T_LEAD,
  ss = (x: number) => x * x * (3 - 2 * x);
const T_DONE = T_REST + T_FLY + T_SPREAD,
  T_WIPE = T_DONE + T_HOLD,
  LOOP = T_WIPE + T_OUT;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a: number[], b: number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
const lerpArr = (a: number[], b: number[], t: number) =>
  a.map((v, i) => v + (b[i] - v) * t);
const hexToRgb = (hex: string): [number, number, number] => {
  const s = hex.replace("#", "");
  const h = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.slice(0, 6);
  const n = parseInt(h, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const HOLD_MS = 450; // keep the loader a beat after the resolve settles, then reveal

export function KeyVacuumLoader({
  done,
  onFinished,
  ink,
  bg,
}: {
  done: boolean;
  onFinished: () => void;
  // The loader's palette: hex/mark colour (`ink`) on `bg`. Adapts to the ambient
  // scheme (light on the always-light website; system light/dark on mobile).
  ink: string;
  bg: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(done);
  const onFinishedRef = useRef(onFinished);
  const inkRef = useRef(ink);
  const bgRef = useRef(bg);
  doneRef.current = done;
  onFinishedRef.current = onFinished;
  inkRef.current = ink;
  bgRef.current = bg;

  useEffect(() => {
    const card = cardRef.current;
    const cv = canvasRef.current;
    if (!card || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const mk = document.createElement("canvas");
    const mctx = mk.getContext("2d");
    if (!mctx) return;

    // Measure the mark's paths. Attach to a hidden <svg> so getTotalLength /
    // getPointAtLength work across browsers.
    const svgns = "http://www.w3.org/2000/svg";
    const pr = document.createElementNS(svgns, "path");
    pr.setAttribute("d", RING);
    const ps = document.createElementNS(svgns, "path");
    ps.setAttribute("d", SWIRL);
    const svg = document.createElementNS(svgns, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    svg.appendChild(pr);
    svg.appendChild(ps);
    document.body.appendChild(svg);
    const LR = pr.getTotalLength(),
      LS = ps.getTotalLength(),
      LT = LR + LS;
    const ringPath = new Path2D(RING),
      swirlPath = new Path2D(SWIRL);

    const keys = new Map<number, { ch: string[]; dim: boolean[] }>();
    const keyFor = (k: number) => {
      if (!keys.has(k)) {
        const r = rng(k * 7919 + 13),
          ch: string[] = [],
          dim: boolean[] = [];
        for (let i = 0; i < N; i++) {
          ch.push(HEX[(r() * 16) | 0]);
          dim.push(r() < 0.14);
        }
        keys.set(k, { ch, dim });
        if (keys.size > 4) keys.delete(keys.keys().next().value as number);
      }
      return keys.get(k)!;
    };
    const noise = (() => {
      const r = rng(99);
      return Array.from({ length: N }, () => r());
    })();

    type Cell = {
      x: number;
      y: number;
      d: number;
      a0: number;
      f: number;
      rf: number;
      st: boolean;
      sx: number;
      sy: number;
      srot: number;
      dl: number;
      R: number;
    };
    let W = 0,
      H = 0,
      dpr = 1,
      fs = 20,
      KS = 0.45,
      C = { x: 0, y: 0 },
      S = 1,
      cells: Cell[] = [];

    function layout() {
      W = card!.clientWidth;
      H = card!.clientHeight;
      if (!W || !H) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv!.width = Math.round(W * dpr);
      cv!.height = Math.round(H * dpr);
      mk.width = cv!.width;
      mk.height = cv!.height;
      const px = W * 0.115,
        top = H * 0.125,
        bot = H * 0.07,
        cw = (W - 2 * px) / COLS,
        chh = (H - top - bot) / ROWS;
      fs = Math.min(cw, chh) * 0.68;
      C = { x: W * 0.47, y: H * 0.4 };
      S = (W * 0.4) / 48;
      KS = (2.6 * S * 1.35) / fs;
      cells = [];
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const x = px + cw * (c + 0.5),
            y = top + chh * (r + 0.5),
            dx = x - C.x,
            dy = y - C.y;
          cells.push({
            x,
            y,
            d: Math.hypot(dx, dy),
            a0: Math.atan2(dy, dx),
          } as Cell);
        }
      const order = cells
        .map((_c, i) => i)
        .sort(
          (a, b) =>
            cells[a].d + noise[a] * cw * 0.7 - (cells[b].d + noise[b] * cw * 0.7),
        );
      order.forEach((i, rank) => {
        const c = cells[i],
          f = (rank + 0.5) / N,
          L = f * LT,
          p = L < LR ? pr.getPointAtLength(L) : ps.getPointAtLength(L - LR);
        const tx = (p.x - CX) * S,
          ty = (p.y - CY) * S;
        c.f = f;
        c.rf = Math.hypot(tx, ty);
        let dl = (Math.atan2(ty, tx) - c.a0) % (2 * Math.PI);
        if (dl < 0) dl += 2 * Math.PI;
        if (dl < 0.6 * Math.PI) dl += 2 * Math.PI;
        const q = L < LR ? pr : ps,
          l0 = L < LR ? L : L - LR,
          a = q.getPointAtLength(Math.max(0, l0 - 0.4)),
          b = q.getPointAtLength(l0 + 0.4);
        let rot = Math.atan2(b.y - a.y, b.x - a.x);
        if (Math.cos(rot) < 0) rot += Math.PI;
        c.st = rank % 2 === 0;
        c.sx = tx;
        c.sy = ty;
        c.srot = rot;
        c.dl = dl;
        c.R = rot + 2 * Math.PI * Math.round((dl * 0.6 - rot) / (2 * Math.PI));
      });
    }

    function glyph(
      ch: string,
      x: number,
      y: number,
      size: number,
      rot: number,
      color: string,
      alpha: number,
    ) {
      ctx!.globalAlpha = alpha;
      ctx!.fillStyle = color;
      if (rot || size !== 1) {
        ctx!.save();
        ctx!.translate(x, y);
        ctx!.rotate(rot);
        ctx!.scale(size, size);
        ctx!.fillText(ch, 0, 0);
        ctx!.restore();
      } else ctx!.fillText(ch, x, y);
    }
    function strokePart(
      m: CanvasRenderingContext2D,
      path: Path2D,
      L: number,
      from: number,
      to: number,
    ) {
      if (to - from < 0.02) return;
      m.setLineDash([to - from, L * 3]);
      m.lineDashOffset = -from;
      m.stroke(path);
    }

    function draw(T: number) {
      if (!W) return;
      const k = Math.floor(T / LOOP),
        t = T - k * LOOP,
        key = keyFor(k);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, W, H);
      ctx!.font = `500 ${fs}px "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace`;
      ctx!.textAlign = "center";
      ctx!.textBaseline = "middle";

      // Loader palette: ink (the hex chars + mark) on bg; dim chars are a muted
      // blend toward the background.
      const inkRGB = hexToRgb(inkRef.current),
        dimRGB = lerpArr(inkRGB, hexToRgb(bgRef.current), 0.45),
        inkCss = `rgb(${inkRGB.join(",")})`;

      for (let i = 0; i < N; i++) {
        const c = cells[i],
          start = T_REST + c.f * T_SPREAD,
          u = (t - start) / T_FLY,
          base = key.dim[i] ? dimRGB : inkRGB;
        if (u >= 1) continue;
        if (u <= 0) {
          const pre = clamp((t - start + 0.4) / 0.4),
            j = pre * pre * 1.3;
          glyph(
            key.ch[i],
            c.x + Math.sin(T * 47 + i) * j,
            c.y + Math.cos(T * 53 + i * 2) * j,
            1,
            0,
            mix(base, base, 0),
            1,
          );
        } else {
          const v = clamp((t - start) / F),
            g = ss(v),
            r = c.d + (c.rf - c.d) * ss(clamp(v / 0.78)),
            th = c.a0 + c.dl * g;
          glyph(
            key.ch[i],
            C.x + r * Math.cos(th),
            C.y + r * Math.sin(th),
            1 + (KS - 1) * ss(clamp(v / 0.85)),
            c.R * g,
            mix(base, inkRGB, v),
            c.st ? 1 : 1 - 0.7 * ss(clamp((v - 0.5) / 0.5)),
          );
        }
      }
      if (t > T_WIPE) {
        const nk = keyFor(k + 1);
        for (let i = 0; i < N; i++) {
          const q = (t - T_WIPE - (i / N) * (T_OUT - 0.35)) / 0.3;
          if (q <= 0) continue;
          const ch = q < 1 ? HEX[(i * 7 + Math.floor(T * 24)) & 15] : nk.ch[i];
          glyph(
            ch,
            cells[i].x,
            cells[i].y,
            1,
            0,
            mix(nk.dim[i] ? dimRGB : inkRGB, inkRGB, 0),
            clamp(q),
          );
        }
      }
      const P = clamp((t - T_REST - T_FLY) / T_SPREAD) * LT;
      let w = clamp((t - T_WIPE) / (T_OUT * 0.75));
      w = w * w * (3 - 2 * w) * LT;
      const pulse = 1 + 0.05 * Math.sin(Math.PI * clamp((t - T_DONE) / 0.4));
      const lead =
          clamp((t - T_REST - F) / 0.3) * (1 - clamp((t - T_DONE + 0.1) / 0.1)),
        span = LT * (T_LEAD / T_SPREAD + 0.03);
      if (lead > 0) {
        ctx!.save();
        ctx!.translate(C.x, C.y);
        ctx!.scale(S, S);
        ctx!.translate(-CX, -CY);
        ctx!.strokeStyle = inkCss;
        ctx!.lineWidth = 2.6;
        ctx!.lineCap = "butt";
        ctx!.lineJoin = "round";
        ctx!.globalAlpha = 0.07 * lead;
        for (let n = 1; n <= 4; n++) {
          const e = Math.min(LT, P + (span * n) / 4);
          strokePart(ctx!, ringPath, LR, Math.min(P, LR), Math.min(e, LR));
          strokePart(ctx!, swirlPath, LS, Math.max(0, P - LR), Math.max(0, e - LR));
        }
        ctx!.restore();
        ctx!.setLineDash([]);
      }
      const tex = true, // texture always on ("dark characters" mode)
        m = tex ? mctx! : ctx!;
      if (tex) {
        mctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
        mctx!.clearRect(0, 0, W, H);
      }
      m.globalAlpha = 1;
      m.save();
      m.translate(C.x, C.y);
      m.scale(pulse, pulse);
      m.save();
      m.scale(S, S);
      m.translate(-CX, -CY);
      m.strokeStyle = inkCss;
      m.lineWidth = 2.6;
      m.lineCap = "round";
      m.lineJoin = "round";
      strokePart(m, ringPath, LR, Math.min(w, LR), Math.min(P, LR));
      strokePart(m, swirlPath, LS, Math.max(0, w - LR), Math.max(0, P - LR));
      m.restore();
      m.setLineDash([]);
      if (tex) {
        // Erase the character shapes out of the stroke (not fill them with a
        // fixed dark), so the holes always show the morphing background behind.
        m.globalCompositeOperation = "destination-out";
        m.font = `500 ${2.6 * S * 1.35}px "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace`;
        m.textAlign = "center";
        m.textBaseline = "middle";
        for (let i = 0; i < N; i++) {
          const c = cells[i];
          if (!c.st) continue;
          const a = clamp((t - T_REST - c.f * T_SPREAD - T_FLY) / 0.06 + 1);
          if (a <= 0) continue;
          m.globalAlpha = a * (key.dim[i] ? 0.85 : 0.6);
          m.fillStyle = "#000";
          m.save();
          m.translate(c.sx, c.sy);
          m.rotate(c.srot);
          m.fillText(key.ch[i], 0, 0);
          m.restore();
        }
        m.globalCompositeOperation = "source-over";
      }
      m.restore();
      if (tex) {
        ctx!.setTransform(1, 0, 0, 1, 0, 0);
        ctx!.globalAlpha = 1;
        ctx!.drawImage(mk, 0, 0);
      }
    }

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let T = 0,
      last = 0,
      fired = false,
      raf = 0,
      doneAt = 0; // wall-clock ms when the resolve settled (starts the morph)

    const fire = () => {
      if (fired) return;
      fired = true;
      onFinishedRef.current();
    };

    function frame(now: number) {
      if (doneRef.current && !doneAt) doneAt = now;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      T += dt; // natural speed, always
      draw(T);
      // A short beat after the resolve settles, hand off to the reveal.
      if (doneAt && !fired && now - doneAt >= HOLD_MS) fire();
      raf = requestAnimationFrame(frame);
    }

    function paintStill() {
      draw(T_REST + T_FLY + T_SPREAD * 0.45);
    }

    const ro = new ResizeObserver(() => {
      layout();
      if (still) paintStill();
    });
    ro.observe(card);
    layout();

    let stillTimer: ReturnType<typeof setInterval> | undefined;
    if (still) {
      paintStill();
      stillTimer = setInterval(() => {
        if (doneRef.current) {
          clearInterval(stillTimer);
          fire();
        }
      }, 100);
    } else {
      raf = requestAnimationFrame((n) => {
        last = n;
        frame(n);
      });
    }

    return () => {
      cancelAnimationFrame(raf);
      if (stillTimer) clearInterval(stillTimer);
      ro.disconnect();
      svg.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={cardRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        background: "transparent",
        overflow: "hidden",
      }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Loading"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      />
      <span
        style={{
          position: "absolute",
          left: "max(22px, 11.5%)",
          top: 22,
          font: "500 11px system-ui, sans-serif",
          letterSpacing: ".16em",
          color: ink,
          opacity: 0.45,
        }}
      >
        PUBLIC KEY
      </span>
    </div>
  );
}
