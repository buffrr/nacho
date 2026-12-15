/* eslint-disable @typescript-eslint/no-explicit-any */
// Hero device-frame key animation — faithful port of the "nacho home hero"
// design's DCLogic driver (HomeFrame.dc.html). A grid of public-key characters
// swirls into the keyname glyph, which morphs into the @ of alice@bitcoin; the
// card turns over to the signed profile, a tap opens a proof, and it cross-
// verifies. Pure imperative canvas + classList work on the elements inside the
// passed-in wrapper (which holds .ka and the .ka-ctl controls); React (HeroPhone)
// only mounts the markup and wires the control buttons to the returned api.
//
// Logic, constants and drawing math are copied unchanged from the design; the
// only changes are: `self._ka*` instance fields → local vars, `_kaFind(document)`
// → the wrapper's `.ka`, and control hooks exposed via the return value.

export type KeyAnim = { toggle: () => void; jump: (i: number) => void; destroy: () => void };

export function initKeyAnim(wrap: HTMLElement): KeyAnim {
  let dead = false;

  const RING = 'M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z';
  const SWIRL = 'M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067';
  const CX = 19.082, CY = 15.738, SW_BIG = 2.6, SW_IN = 3.69;
  const COLS = 8, ROWS = 16, N = COLS * ROWS, HEX = '0123456789abcdef';
  const UI = '-apple-system,"SF Pro Display",Inter,system-ui,sans-serif', MONO = 'ui-monospace,"SF Mono","JetBrains Mono",Menlo,Consolas,monospace';
  // The keyname words (alice / bitcoin) are set in IBM Plex Mono — already loaded
  // for the terminal pills, so no extra font. The @ stays a drawn glyph (a path),
  // so its shape is unaffected.
  const NAMEF = "'IBM Plex Mono', ui-monospace, 'SF Mono', monospace";

  // key side: the approved swirl and name, on its own clock (seconds at 1x; the hero plays it at RATE)
  const RATE = 2;
  const T_REST = .9, T_FLY = 1.5, T_LEAD = .32, T_SPREAD = 3.6, F = T_FLY - T_LEAD;
  const T_DONE = T_REST + T_FLY + T_SPREAD, T_FUSE = T_DONE + .05, T_MORPH = T_DONE + .55, D_MORPH = .95;
  const T_LET = T_MORPH + D_MORPH * .7, T_SET = T_MORPH, D_SET = 1, D_SPLIT = 1, T_CAP = T_MORPH + 1.15, T_KEY = T_MORPH + 1.4, D_KEY = .8, T_STATIC = T_KEY + D_KEY + .5;
  // the rest of the hero, in real seconds from the start of a loop
  const B: any = { name: T_DONE / RATE, flip: 5.9, open: 7.9, tap: 9.05, proof: 9.3, c1: 10.5, c2: 11.3, seal: 11.8, clear: 15.4, gone: 15.85, back: 15.95, fresh: 16.5, loop: 17.15 };
  const WHITE = [255, 255, 255], DIM = [156, 148, 134];

  // elements are looked up by name and re-found if the page re-renders them
  let ka: any = null, cache: any = {};
  function root() { if (!ka || !ka.isConnected) { ka = wrap.querySelector('.ka'); cache = {}; } return ka; }
  function q(n: string): any {
    let e = cache[n]; if (e && e.isConnected) return e;
    if (!wrap) return null;
    e = wrap.querySelector('[data-ka="' + n + '"]'); cache[n] = e; return e;
  }
  let cv: any = null, ctx: any = null;
  function canvas() { const e = q('cv'); if (e && e !== cv) { cv = e; ctx = cv.getContext('2d'); W = 0; } return e ? cv : null; }
  const mk = document.createElement('canvas'), mctx: any = mk.getContext('2d');
  // two hidden paths, used only to measure the symbol
  const NS = 'http://www.w3.org/2000/svg', probe: any = document.createElementNS(NS, 'svg'), pr: any = document.createElementNS(NS, 'path'), ps: any = document.createElementNS(NS, 'path');
  probe.setAttribute('width', '0'); probe.setAttribute('height', '0'); probe.setAttribute('aria-hidden', 'true'); probe.style.position = 'absolute';
  pr.setAttribute('d', RING); ps.setAttribute('d', SWIRL); probe.appendChild(pr); probe.appendChild(ps); document.body.appendChild(probe);
  const LR = pr.getTotalLength(), LS = ps.getTotalLength(), LT = LR + LS;
  const ringPath = new Path2D(RING), swirlPath = new Path2D(SWIRL);
  const L_TAIL = (() => { let best = LS, bd = 1e9; for (let L = LS * .5; L <= LS; L += .1) { const p = ps.getPointAtLength(L), d = Math.hypot(p.x - 19.0821, p.y - 28.5246); if (d < bd) { bd = d; best = L; } } return best; })();
  const endAt = true;   // the tail leaves the symbol and falls to become the tip of the pointer to the key
  const split = true;   // true: the tail parts from the symbol as it starts to shrink, instead of after the name has formed

  function rng(seed: number) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const keys = new Map<number, any>(), seed0 = Math.random() * 1e6 | 0;
  function keyFor(k: number) {
    if (!keys.has(k)) { const r = rng(k * 7919 + 13 + seed0), ch: any[] = [], dim: any[] = []; for (let i = 0; i < N; i++) { ch.push(HEX[r() * 16 | 0]); dim.push(r() < .14); } keys.set(k, { ch, dim }); if (keys.size > 4) keys.delete(keys.keys().next().value as number); }
    return keys.get(k);
  }
  const noise = (() => { const r = rng(99); return Array.from({ length: N }, () => r()); })();
  const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const ss = (x: number) => x * x * (3 - 2 * x), io = (x: number) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

  let W = 0, H = 0, dpr = 1, fs = 20, KS = .45, C: any = { x: 0, y: 0 }, S = 1, cells: any[] = [];
  let em = 36, x0 = 0, xR = 0, yb = 0, Ss = 1, Cs: any = { x: 0, y: 0 }, nameL: any = null, nameR: any = null, U = 1, sig = '';
  function word(w: string, m: (s: string) => number) { const t = -.03; return { word: w, x: [...w].map((c, i) => m(w.slice(0, i + 1)) - m(c) + i * t), w: m(w) + w.length * t }; }
  function layout() {
    if (!cv.clientWidth || !cv.clientHeight) { W = 0; return; }
    W = 360; H = 700; dpr = Math.min((window.devicePixelRatio || 1) * 1.5, 3); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); mk.width = cv.width; mk.height = cv.height;
    U = W / 340; sig = '';
    const px = W * .115, top = H * .125, bot = H * .07, cw = (W - 2 * px) / COLS, chh = (H - top - bot) / ROWS;
    fs = Math.min(cw, chh) * .68; C = { x: W * .47, y: H * .4 }; S = W * .4 / 48; KS = SW_BIG * S * 1.35 / fs;
    cells = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = px + cw * (c + .5), y = top + chh * (r + .5), dx = x - C.x, dy = y - C.y;
      cells.push({ x, y, d: Math.hypot(dx, dy), a0: Math.atan2(dy, dx) });
    }
    const order = cells.map((c, i) => i).sort((a, b) => (cells[a].d + noise[a] * cw * .7) - (cells[b].d + noise[b] * cw * .7));
    order.forEach((i, rank) => {
      const c = cells[i], f = (rank + .5) / N, L = f * LT, p = L < LR ? pr.getPointAtLength(L) : ps.getPointAtLength(L - LR);
      const tx = (p.x - CX) * S, ty = (p.y - CY) * S;
      c.f = f; c.rf = Math.hypot(tx, ty);
      let dl = (Math.atan2(ty, tx) - c.a0) % (2 * Math.PI); if (dl < 0) dl += 2 * Math.PI; if (dl < .6 * Math.PI) dl += 2 * Math.PI;
      const qq = L < LR ? pr : ps, l0 = L < LR ? L : L - LR, a = qq.getPointAtLength(Math.max(0, l0 - .4)), b = qq.getPointAtLength(l0 + .4);
      let rot = Math.atan2(b.y - a.y, b.x - a.x); if (Math.cos(rot) < 0) rot += Math.PI;
      c.st = rank % 2 === 0; c.sx = tx; c.sy = ty; c.srot = rot; c.dl = dl;
      c.R = rot + 2 * Math.PI * Math.round((dl * .6 - rot) / (2 * Math.PI));
    });
    // the name: alice, the symbol in a 1.67em box set the way the site sets it, bitcoin
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.font = `700 100px ${NAMEF}`;
    const m = (s: string) => ctx.measureText(s).width / 100;
    nameL = word('alice', m); nameR = word('bitcoin', m);
    const total = nameL.w + 1.04 + nameR.w;
    em = Math.min(W * .8 / total, 48); x0 = (W - total * em) / 2; yb = H * .375;
    const B2 = 1.67 * em, boxL = x0 + (nameL.w - .2) * em;
    // AT_DY nudges the @ glyph's resting vertical centre to sit optically centred
    // with the mono "alice"/"bitcoin" letters (the original offset was tuned for
    // the old sans font). Positive = down.
    const AT_DY = .06 * em;
    Ss = B2 / 48; Cs = { x: boxL + .439 * B2, y: yb - 1.07 * em + .39 * B2 + AT_DY }; xR = x0 + (nameL.w + 1.04) * em;
  }

  function glyph(ch: string, x: number, y: number, size: number, rot: number, color: string, alpha: number) {
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    if (rot || size !== 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(size, size); ctx.fillText(ch, 0, 0); ctx.restore(); }
    else ctx.fillText(ch, x, y);
  }
  function strokePart(m: any, path: Path2D, L: number, from: number, to: number) {
    if (to - from < .02) return;
    m.setLineDash([to - from, L * 3]); m.lineDashOffset = -from; m.stroke(path);
  }

  function drawName(t: number) {
    if (t <= T_LET) return;
    ctx.font = `700 ${em}px ${NAMEF}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff';
    const side = (nm: any, ox: number, dir: number, c0: number, c1: number) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(c0, yb - em * 1.3, c1 - c0, em * 2); ctx.clip();   // unfold from behind the symbol's edge
      const n = nm.word.length;
      for (let i = 0; i < n; i++) {
        const k = dir < 0 ? n - 1 - i : i, p = clamp((t - T_LET - k * .055) / .65), e = 1 - Math.pow(1 - p, 4);
        if (e <= 0) continue;
        ctx.globalAlpha = clamp(e * 1.6);
        ctx.fillText(nm.word[i], ox + nm.x[i] * em - dir * (1 - e) * .36 * em, yb);
      }
      ctx.restore();
    };
    side(nameL, x0, -1, 0, x0 + (nameL.w + .03) * em);
    side(nameR, xR, 1, xR - .03 * em, W);
    ctx.globalAlpha = 1;
  }
  const capYOf = () => yb + em * (endAt ? .16 : .4) + 32 * U;
  // the tail lets go of the symbol, shortens to a dot as it falls, and the line it leaves behind is the pointer to the key
  function drawTail(t: number) {
    const sp = clamp((t - T_SET) / D_SET); if (sp <= 0) return;
    const y0 = capYOf() + 16 * U, y1 = y0 + 24 * U, EX = 35.6067, EY = 39.3443;
    const ex0 = Cs.x + (EX - CX) * Ss, ey0 = Cs.y + (EY - CY) * Ss, ex = ex0 + (W / 2 - ex0) * ss(sp), ey = ey0 + (y1 - ey0) * io(sp);
    if (ey > y0 + .5) {
      const g = ctx.createLinearGradient(0, y0, 0, ey); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.6)');
      ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.5 * U; ctx.lineCap = 'round'; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(W / 2, y0); ctx.lineTo(ex, ey); ctx.stroke();
    }
    const from = L_TAIL + (LS - L_TAIL) * ss(clamp(sp / .6)), wpx = SW_IN * Ss + (6.4 * U - SW_IN * Ss) * sp;
    ctx.globalAlpha = 1 - .25 * sp;
    if (LS - from > .05) {
      ctx.save(); ctx.translate(ex, ey); ctx.scale(Ss, Ss); ctx.translate(-EX, -EY);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = wpx / Ss; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      strokePart(ctx, swirlPath, LS, from, LS); ctx.restore(); ctx.setLineDash([]);
    } else { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, ey, wpx / 2, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  // split: the tail parts from the symbol the moment it starts to shrink. The @ rises into the name; the tail shrinks toward its
  // own end, becomes a dot and settles as the tip of the pointer, and the pointer's line then grows up from it
  function drawTailSplit(t: number) {
    const sp = clamp((t - T_MORPH) / D_SPLIT); if (sp <= 0) return;
    const y0 = capYOf() + 16 * U, y1 = y0 + 24 * U, EX = 35.6067, EY = 39.3443;
    const ex0 = C.x + (EX - CX) * S, ey0 = C.y + (EY - CY) * S, k = io(sp), ex = ex0 + (W / 2 - ex0) * k, ey = ey0 + (y1 - ey0) * k;
    const sc = S * Math.pow(Ss / S, ss(sp)), from = L_TAIL + (LS - L_TAIL) * ss(clamp(sp / .75)), wpx = SW_BIG * S + (6.4 * U - SW_BIG * S) * ss(sp);
    const g = ss(clamp((t - T_MORPH - D_SPLIT * .85) / .45));
    if (g > 0) {
      const top = ey - (ey - y0) * g, gr = ctx.createLinearGradient(0, top, 0, ey); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.6)');
      ctx.globalAlpha = 1; ctx.strokeStyle = gr; ctx.lineWidth = 1.5 * U; ctx.lineCap = 'round'; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(W / 2, top); ctx.lineTo(ex, ey); ctx.stroke();
    }
    ctx.globalAlpha = 1 - .25 * sp;
    if (LS - from > .05) {
      ctx.save(); ctx.translate(ex, ey); ctx.scale(sc, sc); ctx.translate(-EX, -EY);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = wpx / sc; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      strokePart(ctx, swirlPath, LS, from, LS); ctx.restore(); ctx.setLineDash([]);
    } else { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, ey, wpx / 2, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function drawInfo(t: number, T: number, key: any) {
    if (t <= T_CAP) return;
    const capY = capYOf(), a = ss(clamp((t - T_CAP) / .45));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = a * .88; ctx.fillStyle = '#ffffff'; ctx.font = `600 ${15 * U}px ${UI}`;
    ctx.fillText('tied to your public key', W / 2, capY + (1 - a) * 8 * U);
    const b = endAt ? 0 : ss(clamp((t - T_CAP - .15) / .4));
    if (b > 0) {
      const y0 = capY + 16 * U, y1 = y0 + 24 * U * b, g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.6)');
      ctx.globalAlpha = b; ctx.strokeStyle = g; ctx.lineWidth = 1.5 * U; ctx.lineCap = 'round'; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(W / 2, y0); ctx.lineTo(W / 2, y1); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(W / 2, y1, 3.2 * U, 0, 7); ctx.fill();
    }
    // the whole key again, as a small grid in the style of the opening screen, spreading out from the link
    if (t > T_KEY) {
      const GC = 16, px2 = W * .115, gw = (W - 2 * px2) / GC, gh = 22 * U, top = capY + 56 * U, far = Math.hypot(W / 2 - px2, gh * (N / GC));
      ctx.font = `500 ${gw * .78}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < N; i++) {
        const x = px2 + gw * (i % GC + .5), y = top + gh * ((i / GC | 0) + .5), qv = (t - T_KEY - Math.hypot(x - W / 2, y - top) / far * D_KEY) / .28;
        if (qv <= 0) continue;
        ctx.globalAlpha = clamp(qv) * (key.dim[i] ? .5 : .92); ctx.fillStyle = key.dim[i] ? '#9c9486' : '#ffffff';
        ctx.fillText(qv < 1.2 ? HEX[(i * 7 + Math.floor(T * 24)) & 15] : key.ch[i], x, y + (1 - ss(clamp(qv))) * 5 * U);
      }
    }
    ctx.globalAlpha = 1;
  }

  // t: position on the key-side clock. T: free-running time, for the small jitters
  function draw(t: number, key: any, T: number) {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.font = `500 ${fs}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < N; i++) {
      const c = cells[i], start = T_REST + c.f * T_SPREAD, u = (t - start) / T_FLY, base = key.dim[i] ? DIM : WHITE;
      if (u >= 1) continue;
      if (u <= 0) glyph(key.ch[i], c.x, c.y, 1, 0, mix(base, base, 0), 1);
      else {
        const v = clamp((t - start) / F), fr = ss(clamp(v / .78)), g = .78 * fr * fr * fr + .22 * ss(clamp((v - .55) / .45)), th = c.a0 + c.dl * g;
        const co = Math.cos(th), si = Math.sin(th), EDGE = 16 * U;
        const wall = Math.min(co > 1e-6 ? (W - EDGE - C.x) / co : co < -1e-6 ? (EDGE - C.x) / co : 1e9, si > 1e-6 ? (H - EDGE - C.y) / si : si < -1e-6 ? (EDGE - C.y) / si : 1e9);
        const r = Math.min(c.d + (c.rf - c.d) * fr, wall);
        glyph(key.ch[i], C.x + r * co, C.y + r * si, 1 + (KS - 1) * ss(clamp(v / .85)), c.R * g, mix(base, WHITE, v), c.st ? 1 : 1 - .7 * ss(clamp((v - .5) / .5)));
      }
    }
    const P = clamp((t - T_REST - T_FLY) / T_SPREAD) * LT;
    const lead = clamp((t - T_REST - F) / .3) * (1 - clamp((t - T_DONE + .1) / .1)), span = LT * (T_LEAD / T_SPREAD + .03);
    if (lead > 0) {
      ctx.save(); ctx.translate(C.x, C.y); ctx.scale(S, S); ctx.translate(-CX, -CY);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = SW_BIG; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.globalAlpha = .07 * lead;
      for (let n = 1; n <= 4; n++) { const e = Math.min(LT, P + span * n / 4); strokePart(ctx, ringPath, LR, Math.min(P, LR), Math.min(e, LR)); strokePart(ctx, swirlPath, LS, Math.max(0, P - LR), Math.max(0, e - LR)); }
      ctx.restore(); ctx.setLineDash([]);
    }
    if (P > 0) {
      const mm = io(clamp((t - T_MORPH) / D_MORPH));
      const mx = C.x + (Cs.x - C.x) * mm, my = C.y + (Cs.y - C.y) * mm, sc = S * Math.pow(Ss / S, mm), lw = SW_BIG + (SW_IN - SW_BIG) * mm;
      const tailEnd = endAt && t > (split ? T_MORPH : T_SET) ? L_TAIL : LS;
      const fz = 1 - ss(clamp((t - T_FUSE) / .5)), tex = fz > 0, m = tex ? mctx : ctx;
      if (tex) { mctx.setTransform(dpr, 0, 0, dpr, 0, 0); mctx.clearRect(0, 0, W, H); }
      m.globalAlpha = 1; m.save(); m.translate(mx, my);
      m.save(); m.scale(sc, sc); m.translate(-CX, -CY);
      m.strokeStyle = '#ffffff'; m.lineWidth = lw; m.lineCap = 'round'; m.lineJoin = 'round';
      strokePart(m, ringPath, LR, 0, Math.min(P, LR));
      strokePart(m, swirlPath, LS, 0, Math.min(tailEnd, Math.max(0, P - LR)));
      m.restore(); m.setLineDash([]);
      if (tex) {
        m.scale(sc / S, sc / S); m.globalCompositeOperation = 'source-atop';
        m.font = `500 ${SW_BIG * S * 1.35}px ${MONO}`; m.textAlign = 'center'; m.textBaseline = 'middle'; m.fillStyle = '#0c0c0e';
        for (let i = 0; i < N; i++) {
          const c = cells[i]; if (!c.st) continue;
          const a = clamp((t - T_REST - c.f * T_SPREAD - T_FLY) / .06 + 1); if (a <= 0) continue;
          m.globalAlpha = a * fz * (key.dim[i] ? .85 : .55);
          m.save(); m.translate(c.sx, c.sy); m.rotate(c.srot); m.fillText(key.ch[i], 0, 0); m.restore();
        }
        m.globalCompositeOperation = 'source-over';
      }
      m.restore();
      if (tex) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(mk, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    if (endAt) (split ? drawTailSplit : drawTail)(t);
    drawName(t); drawInfo(t, T, key);
    const la = ss(clamp((t - T_MORPH - D_MORPH * .45) / .5));
    if (la > 0) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.font = `600 ${20 * U}px ${UI}`;
      ctx.globalAlpha = la * .96; ctx.fillText('Your keyname', W / 2, yb - em * 1.04 - 21 * U + (1 - la) * 8 * U); ctx.globalAlpha = 1;
    }
    const lb = q('l0'); if (lb) lb.style.opacity = 1 - ss(clamp((t - T_MORPH) / .5));   // the corner label bows out once the words on the card take over
  }

  // stage fit and the touch target
  function fit() {
    const r = root(); if (!r) return; const kw = parseFloat(getComputedStyle(r).getPropertyValue('--kw')) || 690;   // --kw: the width the scene needs, narrower on phones
    const sv = Math.max(Math.min(r.clientWidth / kw, r.clientHeight / 748, 1.14), .3).toFixed(3);
    r.style.setProperty('--s', sv);
    wrap.style.setProperty('--s', sv);   // also on the wrapper so the controls (a sibling of .ka) can size to the phone
  }
  function aim() {
    const vp = q('vp'), face = vp && vp.closest('.ka-face'); if (!face) return;
    let x = 0, y = 0; for (let e = vp; e && e !== face; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    face.style.setProperty('--fx', (x + vp.offsetWidth * .62) + 'px'); face.style.setProperty('--fy', (y + vp.offsetHeight * .5) + 'px');
  }

  const FLAGS: any = { 'is-flip': ['flip', 'back'], 'is-open': ['open', 'clear'], 'is-tapped': ['tap', 'clear'], 'is-proof': ['proof', 'clear'], 'is-c1': ['c1', 'gone'], 'is-c2': ['c2', 'gone'], 'is-sealed': ['seal', 'gone'] };
  const T_END = B.seal + 1.6;                                   // it plays once and rests here, on the verified frame
  const BEAT_AT = [0, B.name, B.flip, B.open, B.seal], BEAT_TO = [B.name, B.flip, B.open, B.seal, T_END];
  function setFlags(T: number) { const rig = q('rig'); if (!rig) return; for (const c in FLAGS) { const on = T >= B[FLAGS[c][0]] && T < B[FLAGS[c][1]]; if (rig.classList.contains(c) !== on) rig.classList.toggle(c, on); } if (T >= B.flip) rig.classList.remove('is-pre'); }   // drop the initial flip-animation guard once the first real flip begins
  function snap() { const rig = q('rig'); if (!rig) return; rig.classList.add('noanim'); requestAnimationFrame(() => requestAnimationFrame(() => { const r = q('rig'); if (r) r.classList.remove('noanim'); })); }

  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let T = 0, last = 0, playing = false, ended = false, ready = false, inView = false, autoPaused = false, begun = false, beat = -2, loopK = 0, tx = 0, ty = 0, cx = 0, cy = 0;
  // lifecycle handles (cleaned up in destroy)
  let raf = 0, waitRaf = 0, goTimer: any = 0, jumpTimer: any = 0, ro: any = null, io2: any = null, fitHandler: any = null, visHandler: any = null, moveHandler: any = null;
  function ui() {
    const pp = q('pp'), r = root(), st = ended ? 'replay' : playing ? 'pause' : 'play';
    if (pp && pp.getAttribute('data-s') !== st) { pp.setAttribute('data-s', st); pp.setAttribute('aria-label', st === 'replay' ? 'Replay' : st === 'pause' ? 'Pause' : 'Play'); }
    if (r) r.classList.toggle('is-paused', !playing && !ended && begun);
    const resetting = T >= B.clear; let n = -1;
    for (let i = 0; i < 5; i++) {
      const b = q('b' + i); if (!b) continue;
      const f = resetting ? 0 : clamp((T - BEAT_AT[i]) / (BEAT_TO[i] - BEAT_AT[i]));
      if (b.firstElementChild) b.firstElementChild.style.setProperty('--f', f.toFixed(3));
      if (!resetting && T >= BEAT_AT[i]) n = i;
    }
    if (n !== beat) { beat = n; for (let i = 0; i < 5; i++) { const b = q('b' + i); if (!b) continue; if (i === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); } }
  }
  function paint() {
    if (!canvas()) return;
    if (!W) { layout(); if (!W) return; }
    if (T < B.fresh) {
      const t = T * RATE;
      if (t <= T_STATIC) { draw(t, keyFor(loopK), T); sig = playing ? '' : 'p'; }
      else if (sig !== 's' + loopK) { draw(T_STATIC, keyFor(loopK), T); sig = 's' + loopK; }
    } else if (sig !== 'r' + loopK) { draw(0, keyFor(loopK + 1), T); sig = 'r' + loopK; }   // a fresh key is waiting when the card turns back
  }
  function tick(now: number) {
    if (dead) return;
    const dt = Math.min((now - last) / 1000, .1); last = now;
    if (playing) {
      T += dt;
      if (T >= T_END && T < B.clear) { T = T_END; playing = false; ended = true; }   // rest
      if (T >= B.loop) { T -= B.loop; loopK++; sig = ''; }                             // a replay has finished clearing; start over
    }
    if (root()) {
      if (canvas() && !W) sig = '';
      setFlags(T);
      if (playing || sig === '') paint();
      ui();
      cx += (tx - cx) * .06; cy += (ty - cy) * .06;
      const scene = q('scene');
      if (scene) { scene.style.setProperty('--py', (cx * 3).toFixed(2) + 'deg'); scene.style.setProperty('--px', (-cy * 2.5).toFixed(2) + 'deg'); }
    }
    raf = requestAnimationFrame(tick);
  }
  function play() { if (ended) { ended = false; T = B.clear; } playing = true; autoPaused = false; begun = true; }   // from rest: clear the proof, turn back, go again
  function jump(i: number) {
    if (still || !ready) return;
    const f = q('fit'); if (f) f.style.opacity = 0;
    jumpTimer = setTimeout(() => { T = BEAT_AT[i] + .001; sig = ''; ended = false; snap(); setFlags(T); playing = true; autoPaused = false; begun = true; const g = q('fit'); if (g) g.style.opacity = 1; }, 180);
  }
  function gate() {                                              // runs only while it can be seen
    if (!ready || still) return;
    const vis = inView && !document.hidden;
    if (vis && !begun) play();
    else if (vis && autoPaused) play();
    else if (!vis && playing) { playing = false; autoPaused = true; }
  }
  function relayout() {
    fit(); aim(); if (canvas()) layout();   // layout() resizes (and clears) the canvas
    if (!W) return;
    // Redraw the current frame right away so the canvas is never left blank after a
    // resize/relayout (otherwise the screen flashes empty for a beat on load).
    if (still) draw(T_STATIC, keyFor(0), 0); else { sig = ''; paint(); }
  }

  // the controls under the stage call these
  const toggle = () => { if (!ready || still) return; if (playing) { playing = false; autoPaused = false; } else play(); };

  let tries = 0;
  (function wait() {
    if (dead) return;
    if (!root() || !canvas()) { if (tries++ < 300) waitRaf = requestAnimationFrame(wait); return; }
    // Guard against a 0-dimension first pass (defensive — in practice the layout effect
    // sees the laid-out canvas on the first try). The markup seeds --s inline so the
    // phone is already correctly sized on the server/first paint; fit() confirms it and
    // the key grid is drawn below on mount (a canvas can't be server-rendered).
    if (!cv.clientWidth || !cv.clientHeight) { if (tries++ < 300) waitRaf = requestAnimationFrame(wait); return; }
    fit(); aim(); layout();
    if (window.ResizeObserver) { ro = new ResizeObserver(relayout); ro.observe(ka); }
    fitHandler = relayout; window.addEventListener('resize', relayout);
    if (document.fonts) { document.fonts.load('700 40px "IBM Plex Mono"').then(relayout, () => {}); if (document.fonts.ready) document.fonts.ready.then(relayout); }
    if (still) {
      const rig = q('rig'); if (rig) for (const c in FLAGS) rig.classList.add(c);
      draw(T_STATIC, keyFor(0), 0);
      return;
    }
    const go = () => { if (ready || dead) return; ready = true; relayout(); snap(); setFlags(0); last = performance.now(); raf = requestAnimationFrame(tick); gate(); };
    snap(); setFlags(0); draw(0, keyFor(0), 0);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    goTimer = setTimeout(go, 1500);
    if ('IntersectionObserver' in window) { io2 = new IntersectionObserver((es) => { inView = es[es.length - 1].isIntersecting; gate(); }, { threshold: .35 }); io2.observe(ka); } else inView = true;
    visHandler = gate; document.addEventListener('visibilitychange', gate);
    moveHandler = (e: PointerEvent) => { tx = (e.clientX / window.innerWidth - .5) * 2; ty = (e.clientY / window.innerHeight - .5) * 2; };
    window.addEventListener('pointermove', moveHandler);
  })();

  function destroy() {
    dead = true;
    clearTimeout(goTimer); clearTimeout(jumpTimer); cancelAnimationFrame(waitRaf); cancelAnimationFrame(raf);
    if (ro) ro.disconnect();
    if (io2) io2.disconnect();
    if (fitHandler) window.removeEventListener('resize', fitHandler);
    if (visHandler) document.removeEventListener('visibilitychange', visHandler);
    if (moveHandler) window.removeEventListener('pointermove', moveHandler);
    if (probe && probe.parentNode) probe.parentNode.removeChild(probe);
  }

  return { toggle, jump, destroy };
}
