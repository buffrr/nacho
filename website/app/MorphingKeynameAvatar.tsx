// @ts-nocheck
"use client";

import { useEffect, useRef } from "react";

// The keyname avatar ("avatar-v1") drawn on a <canvas> so it can MORPH between
// names as you type — the colours and outline slide across, the old petals and
// ring turn away as the new ones open. Ported verbatim from the design canvas
// (HomeSplit6 / AddName boards); the same math as lib/keynameAvatar.ts, just the
// animated canvas form. Used for the search field on the add-a-keyname page.

const SHK = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function sha256(str) {
  const src = unescape(encodeURIComponent(str)), n = src.length, len = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(len), w = new Uint32Array(64);
  for (let i = 0; i < n; i++) m[i] = src.charCodeAt(i);
  m[n] = 0x80; const bits = n * 8; m[len - 4] = bits >>> 24; m[len - 3] = (bits >>> 16) & 255; m[len - 2] = (bits >>> 8) & 255; m[len - 1] = bits & 255;
  const h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), rr = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < len; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ (b >>> 10))) | 0; }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + SHK[i] + w[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  const out = new Uint8Array(32); for (let i = 0; i < 8; i++) { out[4 * i] = h[i] >>> 24; out[4 * i + 1] = (h[i] >>> 16) & 255; out[4 * i + 2] = (h[i] >>> 8) & 255; out[4 * i + 3] = h[i] & 255; }
  return out;
}
function oklch(L, C, hDeg) {
  const hh = hDeg * Math.PI / 180, a = C * Math.cos(hh), b = C * Math.sin(hh);
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  const enc = (x) => { const c = Math.min(1, Math.max(0, x)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };
  return [enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
function sealOf(parts) {
  const seal = new Path2D(), N = parts.length === 1 ? parts[0].count * 12 : 192;
  for (let i = 0; i < N; i++) { const t = (i / N) * 2 * Math.PI; let r = 47; for (const k of parts) r += 2.2 * k.w * Math.cos(k.count * t + k.phase); const x = 50 + r * Math.sin(t), y = 50 - r * Math.cos(t); if (i) seal.lineTo(x, y); else seal.moveTo(x, y); }
  seal.closePath(); return seal;
}
const AVP = new Map();
function avParams(name) {
  let v = AVP.get(name); if (v) return v;
  let nm = String(name).trim().toLowerCase(); try { nm = String(name).trim().normalize('NFC').toLowerCase(); } catch (x) {}
  const b = sha256('avatar-v1:' + nm), hue1 = (((b[0] << 8) | b[1]) / 65536) * 360, hue2 = hue1 + [35, 60, -35, -60, 90, -90][b[2] % 6];
  const petals = 3 + (b[4] % 6), kind = b[5] % 3, d = 13 + (b[6] % 9), l = Math.min(38 - d, 14 + (b[7] % 9)), w = kind === 1 ? l : 6 + (b[8] % 8), ring = [];
  for (let i = 0; i < 32; i++) ring.push(((b[12 + (i >> 3)] >> (i & 7)) & 1) === 1);
  const PAD = ((1.6 / 2 + 0.9) / 41.5) * (180 / Math.PI), on = (i) => ring[((i % 32) + 32) % 32], arcs = [];
  let s = 0; while (s < 32 && !(on(s) && !on(s - 1))) s++;
  if (s < 32) for (let i = 0; i < 32;) { if (!on(s + i)) { i++; continue; } let len = 1; while (i + len < 32 && on(s + i + len)) len++; arcs.push([(s + i) * 11.25 + PAD, (s + i + len) * 11.25 - PAD]); i += len; }
  const count = 9 + (b[17] % 8), phase = (b[18] % 8) * (Math.PI / 4);
  v = { top: oklch(0.78, 0.15, hue1), bottom: oklch(0.60, 0.19, hue2), angle: (b[3] % 8) * 45, petals: petals, kind: kind, d: d, l: l, w: w, skew: [0, 0, 24, -24, 40, -40][b[9] % 6], rot: (b[10] % 8) * (360 / petals / 8), arcs: arcs, count: count, phase: phase, seal: sealOf([{ count: count, phase: phase, w: 1 }]) };
  if (AVP.size > 400) AVP.clear(); AVP.set(name, v); return v;
}
const avOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
function identDraw(c, o) {
  const D = Math.PI / 180, base = o.alpha, rgb = (k) => 'rgb(' + Math.round(k[0]) + ',' + Math.round(k[1]) + ',' + Math.round(k[2]) + ')';
  c.save(); c.translate(50, 50); c.scale(o.z, o.z); c.translate(-50, -50); c.globalAlpha = base;
  const a = o.angle * D, sx = 50 * Math.sin(a), sy = 50 * Math.cos(a);
  let g = c.createLinearGradient(50 + sx, 50 - sy, 50 - sx, 50 + sy); g.addColorStop(0, rgb(o.top)); g.addColorStop(1, rgb(o.bottom)); c.fillStyle = g; c.fill(o.seal);
  g = c.createRadialGradient(30, 22, 0, 30, 22, 80); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fill(o.seal);
  for (const s of o.sets) {
    const v = s.v, op = .2 + .6 / v.petals;
    for (let i = 0; i < v.petals; i++) {
      const q = avOut((s.p - .12 - i * .05) / .5); if (q <= 0 || s.a <= 0) continue;
      c.save(); c.translate(50, 50); c.rotate((v.rot + i * 360 / v.petals + (1 - q) * -80 + s.spin + o.tm * 4) * D); if (o.full) c.scale(.84, .84); c.scale(q * (.7 + .3 * s.a), q * (.7 + .3 * s.a)); c.translate(-50, -50);
      c.translate(50, 50 - v.d); c.rotate(v.skew * D); c.translate(-50, -(50 - v.d));
      c.beginPath();
      if (v.kind === 2) { const x = 50 - v.w, y = 50 - v.d - v.l, w = 2 * v.w, h = 2 * v.l, r = Math.min(v.w, v.l) * .55; c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
      else c.ellipse(50, 50 - v.d, v.w, v.l, 0, 0, 2 * Math.PI);
      c.globalAlpha = base * op * q * s.a; c.fillStyle = '#fff'; c.fill(); c.globalAlpha = base * .4 * q * s.a; c.strokeStyle = '#fff'; c.lineWidth = .6; c.stroke();
      c.restore();
    }
  }
  if (o.full) for (const s of o.sets) {
    const q = avOut((s.p - .4) / .55); if (q <= 0 || s.a <= 0) continue;
    c.save(); c.translate(50, 50); c.rotate((-o.tm * 2.5 - s.spin * .5) * D); c.translate(-50, -50); c.globalAlpha = base * .8 * s.a; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.lineCap = 'round';
    for (const ar of s.v.arcs) { c.beginPath(); c.arc(50, 50, 41.5, ar[0] * D - Math.PI / 2, (ar[0] + (ar[1] - ar[0]) * q) * D - Math.PI / 2); c.stroke(); }
    c.restore();
  }
  const gr = 15 * o.glow * (1 + .05 * Math.sin((o.gt == null ? o.tm : o.gt) * 1.7));
  c.globalAlpha = base; g = c.createRadialGradient(50, 50, 0, 50, 50, gr); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.4, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(50, 50, gr, 0, 2 * Math.PI); c.fill();
  g = c.createRadialGradient(50, 50, 0, 50, 50, 50); g.addColorStop(.68, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.12)'); c.fillStyle = g; c.fill(o.seal);
  c.globalAlpha = base * .2; c.strokeStyle = '#fff'; c.lineWidth = .8; c.stroke(o.seal);
  c.restore(); c.globalAlpha = 1;
}
function identStatic(c, name, full) {
  const v = avParams(name), cl = (x) => Math.min(1, Math.max(0, x)), p = 1;
  const back = 1 + .1 * Math.sin(Math.PI * cl(p / .6)) * (1 - cl(p));
  identDraw(c, { top: v.top, bottom: v.bottom, angle: v.angle, seal: v.seal, sets: [{ v: v, p: p, a: 1, spin: 0 }], full: full, tm: 0, alpha: 1, z: (.78 + .22 * avOut(p / .45)) * back, glow: .5 + .5 * avOut(p / .5) });
}
function morphDraw(c, AM, name, now, full) {
  const dt = AM.last ? Math.min(.05, (now - AM.last) / 1000) : 0; AM.last = now; AM.t += dt * AM.rate; AM.g += dt;
  if (name !== AM.name) {
    const nv = avParams(name); AM.name = name;
    if (!AM.top) { AM.top = nv.top.slice(); AM.bottom = nv.bottom.slice(); AM.ang = nv.angle; }
    for (const s of AM.sets) s.live = false;
    AM.sets.push({ v: nv, p: AM.sets.length ? .1 : 0, a: 1, spin: 0, m: AM.sets.length ? 0 : 1, live: true }); if (AM.sets.length > 4) AM.sets.shift();
  }
  const live = AM.sets[AM.sets.length - 1]; if (!live) return;
  const v = live.v, k = 1 - Math.exp(-dt * 9);
  for (let i = 0; i < 3; i++) { AM.top[i] += (v.top[i] - AM.top[i]) * k; AM.bottom[i] += (v.bottom[i] - AM.bottom[i]) * k; }
  AM.ang += ((((v.angle - AM.ang) % 360) + 540) % 360 - 180) * k; AM.come = Math.min(1, AM.come + dt / .5);
  let gone = 0;
  for (const s of AM.sets) { if (s.live) { s.p = Math.min(1, s.p + dt / .75); s.m = Math.min(1, s.m + dt / .3); } else { s.a = Math.max(0, s.a - dt / .3); s.spin += dt * 140; gone += s.a; } }
  AM.sets = AM.sets.filter((s) => s.live || s.a > 0);
  const w = live.m * live.m * (3 - 2 * live.m), parts = [{ count: v.count, phase: v.phase, w: gone > 0 ? w : 1 }];
  if (gone > 0) for (const s of AM.sets) if (!s.live) parts.push({ count: s.v.count, phase: s.v.phase, w: (1 - w) * s.a / gone });
  identDraw(c, { top: AM.top, bottom: AM.bottom, angle: AM.ang, seal: parts.length === 1 ? v.seal : sealOf(parts), sets: AM.sets, full: full, tm: AM.t, gt: AM.g, alpha: Math.min(1, AM.come / .4), z: (.8 + .2 * avOut(AM.come)) * (1 + .06 * Math.sin(Math.PI * live.m) * (AM.sets.length > 1 ? 1 : 0)), glow: .6 + .4 * avOut(AM.come) });
}

export function MorphingKeynameAvatar({ name, size = 32, full }: { name: string; size?: number; full?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nameRef = useRef(name);
  nameRef.current = name && name.trim() ? name.trim() : "a@bitcoin";
  const isFull = full ?? size >= 48;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const scale = (size * dpr) / 100;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, 100, 100);
      identStatic(ctx, nameRef.current, isFull);
      return;
    }

    const AM = { name: "", top: null, bottom: null, ang: 0, sets: [], last: 0, come: 0, t: 0, g: 0, rate: 1 } as Record<string, unknown>;
    let raf = 0;
    const frame = (now: number) => {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, 100, 100);
      morphDraw(ctx, AM, nameRef.current, now, isFull);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size, isFull]);

  return <canvas ref={canvasRef} style={{ width: size, height: size, display: "block" }} aria-hidden="true" />;
}
