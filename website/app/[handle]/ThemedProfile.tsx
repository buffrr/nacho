"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { recordMeta, glyphBackground, displayValue, type RecordMeta } from "@/lib/records";
import { proofUrl } from "@/lib/prove/check";
import { Icon } from "@/lib/icons";
import { buildPaySheet, isPaymentKey } from "@/lib/payment";
import type { Tokens } from "@/lib/theme/theme";
import type { Data, Rec } from "../ProfileCard";
import { PaySheet } from "./PaySheet";

// The themed profile — the faithful port of nacho-concept-themes
// (ThemesDesktop.dc.html). Default (base nacho) stays in ProfileView; this
// renders whenever a theme is in effect. Three layout families:
//   • terminal — left-aligned, `>` prompt + blinking cursor, wobbling outline
//     rows, a solid green Pay bar, `##` / `[ sovereign ]` / `//` chrome.
//   • amber    — a framed phosphor screen: bracket rules, avatar beside the
//     name, uppercase headings with a rule + [count], clipped outline rows.
//   • card     — centred column (pop + any custom nacho-based theme), link
//     styling driven entirely by the tokens (fill/shape/style/icons).
// Everything draws from `t` (the resolved tokens) so the editor's live preview
// and this page stay in lockstep.

type Outcome =
  | { status: "verified"; platform: string; account: string; source: string; via: "platform" | "notary"; accountId: string | null }
  | { status: "failed"; reason: string; message: string; found?: string }
  | { status: "unavailable"; message: string };

const recordId = (r: { type: string; key: string; value: string[] }) => `${r.type}:${r.key}:${r.value[0] ?? ""}`;
const initials = (h: string) => h.split("@")[0].replace(/^@/, "").slice(0, 2) || "@";
const short = (v: string) => (v.length <= 20 ? v : `${v.slice(0, 10)}…${v.slice(-6)}`);

const HUES = [251, 220, 195, 170, 145, 120, 280, 310, 340, 5];
function hueFor(s: string): number {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return HUES[h % HUES.length];
}

// rgba()/lighten() let the detail layouts derive their second (dim / bright)
// tone from the one accent the tokens carry (terminal uses one green for labels
// and a paler mint for values; amber a brighter head and dim rules).
function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function lighten(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  const m = (x: number) => Math.round(x + (255 - x) * a);
  return `#${((m((n >> 16) & 255) << 16) | (m((n >> 8) & 255) << 8) | m(n & 255)).toString(16).padStart(6, "0")}`;
}
const clip = (c: number) => `polygon(${c}px 0,calc(100% - ${c}px) 0,100% ${c}px,100% calc(100% - ${c}px),calc(100% - ${c}px) 100%,${c}px 100%,0 calc(100% - ${c}px),0 ${c}px)`;

function Seal({ size = 20, fill, tick = "#FFFFFF", outline }: { size?: number; fill: string; tick?: string; outline?: string | null }) {
  const os = outline ? { stroke: outline, strokeWidth: 1.4 } : {};
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ flex: `0 0 ${size}px` }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} {...os} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" {...os} />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke={tick} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Bolt({ color, size = 16 }: { color: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flex: `0 0 ${size}px` }}><path d="M13.5 2L5 13.5h5.5L9.5 22 19 10h-6z" /></svg>;
}

function Glyph({ meta, size = 30 }: { meta: RecordMeta; size?: number }) {
  return (
    <span aria-hidden="true" style={{ flex: `0 0 ${size}px`, height: size, borderRadius: 8, background: glyphBackground(meta), color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon name={meta.icon} size={Math.round(size / 2)} />
    </span>
  );
}

// `outcomes` lets a caller (the /app live preview) supply verification results
// directly and skip the network fetch — so the editor renders this exact
// component against the handle's unsaved records and theme.
export function ThemedProfile({ data, t, outcomes: outcomesProp }: { data: Data; t: Tokens; outcomes?: Record<string, Outcome> }) {
  const handle = data.handle;
  const local = handle.split("@")[0].replace(/^@/, "");
  const hue = hueFor(handle);
  const L = t.link;

  const term = t.details === "terminal";
  const amber = t.details === "amber";
  const accent = t.accent ?? t.text;

  // ── Data (same shape as the default view) ──────────────────────────────
  const recs = data.records ?? [];
  const metaOf = (r: Rec) => recordMeta(r.type, r.key);
  const note = recs.find((r) => r.key === "note" || r.key === "notes");
  // All payment records → one Pay button that opens the sheet (PAY-BUTTON.md §5).
  const payRecs = recs.filter((r) => r.type === "addr" && isPaymentKey(r.key));
  const paySheet = useMemo(
    () => buildPaySheet(local, payRecs.map((r) => ({ key: r.key, value: r.value[0] ?? "" })).filter((r) => r.value)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recs, local],
  );
  const [payOpen, setPayOpen] = useState(false);
  const links = recs.filter((r) => metaOf(r).href && r !== note);

  const [fetched, setFetched] = useState<Record<string, Outcome> | null>(null);
  useEffect(() => {
    if (outcomesProp !== undefined) return; // supplied by the preview — don't fetch
    let abort = false;
    fetch(`/api/verify?handle=${encodeURIComponent(handle)}`)
      .then((r) => r.json())
      .then((d) => { if (!abort) setFetched((d?.outcomes as Record<string, Outcome>) ?? {}); })
      .catch(() => { if (!abort) setFetched({}); });
    return () => { abort = true; };
  }, [handle, outcomesProp]);

  const outcomes = outcomesProp !== undefined ? outcomesProp : fetched;
  const loading = outcomes === null;
  const verifiedOf = (r: Rec) => { const o = outcomes?.[recordId(r)]; return o && o.status === "verified" ? o : null; };
  // A verified row links to its proof (tweet / /.well-known/spaces.txt / profile)
  // so a visitor can check it — matching the default card's "View proof". An
  // unverified row keeps its plain account link.
  const linkHref = (r: Rec, meta: RecordMeta, isV: boolean) => {
    const o = isV ? verifiedOf(r) : null;
    return (o ? proofUrl(r.key, o.account || r.value[0], r.value) : null) ?? meta.href!(r.value[0]);
  };
  const verified = loading ? [] : links.filter((r) => verifiedOf(r));
  const others = loading ? [] : links.filter((r) => !verifiedOf(r));

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : `https://nacho.io/${handle}`;
    try { if (navigator.share) await navigator.share({ title: handle, url }); else await navigator.clipboard.writeText(url); } catch { /* cancelled */ }
  };

  // ======================================================================
  // TERMINAL
  // ======================================================================
  if (term) {
    const muted = rgba(accent, 0.62);
    const value = lighten(accent, 0.55);
    const row = (r: Rec, isV: boolean) => {
      const meta = metaOf(r);
      return (
        <a key={recordId(r)} href={linkHref(r, meta, isV)} target="_blank" rel="noopener noreferrer" style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, minHeight: 46, padding: "0 10px 0 14px", textDecoration: "none", color: "inherit" }}>
          <span className="nacho-wobble-outline" aria-hidden style={{ inset: 0, borderRadius: 10 }} />
          <span style={{ fontSize: 14, color: t.text }}>{meta.label.toLowerCase()}</span>
          <span style={{ marginLeft: "auto", fontSize: 13, color: value, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 150 }}>{short(displayValue(r.key, r.value[0]))}</span>
          {isV ? <Seal size={20} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} /> : null}
        </a>
      );
    };
    const heading = (label: string) => <p style={{ margin: "24px 0 10px", fontSize: 12, color: muted }}>## {label}</p>;
    return (
      <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
        <div style={{ position: "relative", width: 64, height: 64, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 600, color: t.text }}>
          <span className="nacho-wobble-outline" aria-hidden style={{ inset: 0, borderRadius: 10 }} />
          {initials(handle)}
        </div>
        <p style={{ margin: "18px 0 0", fontSize: 19, fontWeight: 600, color: t.text, textShadow: "var(--glow)", wordBreak: "break-word" }}>{"> "}{handle}<span className="nacho-cursor" style={{ marginLeft: 4 }}>█</span></p>
        <div style={{ marginTop: 6, fontSize: 13, color: t.text }}>[ {data.sovereign ? "sovereign" : "registered"} ]</div>
        {note ? <p style={{ margin: "10px 0 0", fontSize: 13, color: muted }}>// {note.value[0]}</p> : null}

        {paySheet ? (
          <button type="button" onClick={() => setPayOpen(true)} style={{ alignSelf: "stretch", marginTop: 20, display: "flex", alignItems: "center", gap: 10, minHeight: 52, padding: "0 14px", fontSize: 15, fontWeight: 600, color: t.pay.text, background: t.pay.fill ?? "transparent", border: t.pay.borderColor ? `${t.pay.borderWidth}px solid ${t.pay.borderColor}` : "0", borderRadius: 10, cursor: "pointer", textAlign: "left" }}>
            <Bolt color={t.pay.text} /> $ pay {local}
          </button>
        ) : null}

        {loading && links.length ? (
          <div style={{ alignSelf: "stretch" }}>{heading("accounts")}<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{links.map((r) => row(r, false))}</div></div>
        ) : null}
        {verified.length ? (
          <div style={{ alignSelf: "stretch" }}>{heading("verified accounts")}<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{verified.map((r) => row(r, true))}</div></div>
        ) : null}
        {others.length ? (
          <div style={{ alignSelf: "stretch" }}>{heading("other links")}<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{others.map((r) => row(r, false))}</div></div>
        ) : null}

        <p style={{ margin: "26px 0 0", fontSize: 12, color: muted, wordBreak: "break-word" }}>nacho.io/{handle}</p>
        <ShareBridge onShare={share} />
        {payOpen && paySheet ? <PaySheet pay={paySheet} onClose={() => setPayOpen(false)} /> : null}
      </div>
    );
  }

  // ======================================================================
  // AMBER
  // ======================================================================
  if (amber) {
    const head = lighten(accent, 0.42);
    const rule = rgba(accent, 0.65);
    const frame = rgba(accent, 0.8);
    const Bracket = ({ bottom, caption }: { bottom?: boolean; caption?: string }) => (
      <div style={{ display: "flex", alignItems: bottom ? "flex-end" : "flex-start" }}>
        <span aria-hidden style={{ flex: "0 0 10px", height: 9, boxSizing: "border-box", borderLeft: `1px solid ${frame}`, [bottom ? "borderBottom" : "borderTop"]: `1px solid ${frame}` }} />
        <span aria-hidden style={{ flex: "1 1 auto", height: 1, background: frame }} />
        {caption ? <span style={{ padding: "0 14px", fontSize: 13, transform: "translateY(6px)", wordBreak: "break-word" }}>{caption}</span> : null}
        {caption ? <span aria-hidden style={{ flex: "1 1 auto", height: 1, background: frame }} /> : null}
        <span aria-hidden style={{ flex: "0 0 10px", height: 9, boxSizing: "border-box", borderRight: `1px solid ${frame}`, [bottom ? "borderBottom" : "borderTop"]: `1px solid ${frame}` }} />
      </div>
    );
    const heading = (label: string, count: number) => (
      <div style={{ margin: "32px 0 12px", display: "flex", alignItems: "center", gap: 12, fontSize: 13, letterSpacing: "0.04em", textTransform: "uppercase" }}>
        <span>{label}</span>
        <span aria-hidden style={{ flex: "1 1 auto", height: 1, background: rule }} />
        <span>[{count}]</span>
      </div>
    );
    const row = (r: Rec, isV: boolean) => {
      const meta = metaOf(r);
      return (
        <a key={recordId(r)} href={linkHref(r, meta, isV)} target="_blank" rel="noopener noreferrer" style={{ display: "block", textDecoration: "none", color: "inherit", filter: `drop-shadow(0 0 6px ${rgba(accent, 0.25)})` }}>
          <div style={{ clipPath: clip(7), background: rgba(accent, 0.85), padding: 1.5 }}>
            <div style={{ clipPath: clip(7), background: "#160D05", minHeight: 54, padding: "0 12px 0 8px", display: "flex", alignItems: "center", gap: 12, boxSizing: "border-box" }}>
              <span aria-hidden style={{ flex: "0 0 34px", width: 34, height: 34, boxSizing: "border-box", border: `1.5px solid ${accent}`, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", color: accent }}><Icon name={meta.icon} size={18} /></span>
              <span style={{ fontSize: 16, fontWeight: 600, color: head }}>{meta.label}</span>
              <span style={{ marginLeft: "auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 14 }}>{short(displayValue(r.key, r.value[0]))}</span>
              {isV ? <Seal size={22} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} /> : <span aria-hidden style={{ flex: "0 0 22px" }} />}
            </div>
          </div>
        </a>
      );
    };
    const rows = (list: Rec[], isV: boolean) => <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>{list.map((r) => row(r, isV))}</div>;
    const avatar = (
      <div style={{ flex: "0 0 92px", width: 92, height: 92, boxSizing: "border-box", borderRadius: "50%", border: `1.5px solid ${accent}`, boxShadow: `0 0 14px ${rgba(accent, 0.25)}, inset 0 0 14px ${rgba(accent, 0.12)}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, fontWeight: 600, color: head }}>{initials(handle)}</div>
    );
    return (
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 28 }}>
        <Bracket />
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            {avatar}
            <div style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
              <p style={{ margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: "-0.01em", color: head, wordBreak: "break-word" }}>{handle}</p>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 16 }}><span aria-hidden style={{ width: 10, height: 10, borderRadius: "50%", background: accent, boxShadow: `0 0 8px ${accent}` }} />{data.sovereign ? "Sovereign" : "Registered"}</span>
            </div>
          </div>
          {note ? <p style={{ margin: "26px 0 0 4px", fontSize: 16 }}>{note.value[0]}</p> : null}

          {paySheet ? (
            <button type="button" onClick={() => setPayOpen(true)} style={{ display: "block", width: "100%", marginTop: 28, filter: "var(--pay-glow)", border: 0, background: "transparent", color: "inherit", cursor: "pointer", padding: 0 }}>
              <div style={{ clipPath: clip(6), background: t.pay.fill, minHeight: 60, padding: "0 22px", display: "flex", alignItems: "center", gap: 14, color: t.pay.text, fontSize: 20, fontWeight: 600 }}>
                <span aria-hidden style={{ width: 0, height: 0, borderTop: "6px solid transparent", borderBottom: "6px solid transparent", borderLeft: `9px solid ${t.pay.text}` }} /> Pay {local}
              </div>
            </button>
          ) : null}

          {loading && links.length ? <>{heading("accounts", links.length)}{rows(links, false)}</> : null}
          {verified.length ? <>{heading("verified accounts", verified.length)}{rows(verified, true)}</> : null}
          {others.length ? <>{heading("other links", others.length)}{rows(others, false)}</> : null}
        </div>
        <Bracket bottom caption={`nacho.io/${handle}`} />
        <ShareBridge onShare={share} />
        {payOpen && paySheet ? <PaySheet pay={paySheet} onClose={() => setPayOpen(false)} /> : null}
      </div>
    );
  }

  // ======================================================================
  // CARD (pop + any custom nacho-based theme) — centred, token-driven links
  // ======================================================================
  const dark = t.dark;
  const muted = dark ? "rgba(255,255,255,0.62)" : "#6F6860";
  const labelCase = t.labels === "lower" ? "lowercase" : t.labels === "upper" ? "uppercase" : undefined;
  const linkShadow = L.shadow === "hard" ? `0 5px 0 ${L.shadowColor}` : L.shadow === "soft" ? "0 1px 2px rgba(0,0,0,0.06), 0 8px 22px rgba(0,0,0,0.12)" : "none";
  const linkClip = L.clipped ? clip(L.clipSize) : undefined;
  const mutedOnLink = rgba(L.text, 0.72);
  const payShadow = t.pay.shadow === "hard" ? `0 5px 0 ${t.pay.shadowColor}` : t.pay.shadow === "soft" ? "0 1px 2px rgba(0,0,0,0.06), 0 8px 22px rgba(0,0,0,0.12)" : "none";
  const picRadius = t.picture.radius === "50%" ? "50%" : t.picture.radius;

  const CardIcon = ({ meta }: { meta: RecordMeta }) => {
    if (t.icons === "none") return null;
    if (t.icons === "outline") return <span aria-hidden style={{ flex: "0 0 30px", width: 30, height: 30, boxSizing: "border-box", border: `1.5px solid ${L.text}`, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", color: L.text }}><Icon name={meta.icon} size={16} /></span>;
    return <Glyph meta={meta} size={30} />;
  };
  const ThemedLink = ({ children }: { children: ReactNode }) => {
    const inner = (
      <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 54, padding: "0 14px 0 12px", borderRadius: L.radius, clipPath: linkClip, background: L.fill ?? "transparent", color: L.text, boxSizing: "border-box" }}>
        {children}
        {t.fx.wobble ? <span className="nacho-wobble-outline" aria-hidden /> : null}
      </div>
    );
    if (L.clipped && L.borderColor && !t.fx.wobble) {
      return (
        <div style={{ position: "relative", borderRadius: L.radius, clipPath: linkClip, background: L.borderColor, padding: L.borderWidth, boxShadow: linkShadow }}>
          <div style={{ borderRadius: L.radius, clipPath: linkClip, background: L.fill ?? t.background.color }}>{inner}</div>
        </div>
      );
    }
    return <div style={{ position: "relative", borderRadius: L.radius, clipPath: linkClip, border: L.borderColor && !t.fx.wobble ? `${L.borderWidth}px solid ${L.borderColor}` : undefined, boxShadow: linkShadow }}>{inner}</div>;
  };
  const row = (r: Rec, isV: boolean) => {
    const meta = metaOf(r);
    return (
      <a key={recordId(r)} href={linkHref(r, meta, isV)} target="_blank" rel="noopener noreferrer" style={{ display: "block", textDecoration: "none" }}>
        <ThemedLink>
          <CardIcon meta={meta} />
          <span style={{ fontSize: 16, fontWeight: 500, textTransform: labelCase }}>{meta.label}</span>
          <span style={{ marginLeft: "auto", minWidth: 0, fontSize: 14, color: mutedOnLink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{short(displayValue(r.key, r.value[0]))}</span>
          {isV ? <Seal size={20} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} /> : null}
        </ThemedLink>
      </a>
    );
  };
  const heading = (label: string) => <p style={{ alignSelf: "stretch", margin: "30px 0 12px", textAlign: "center", fontSize: 13, fontWeight: 600, color: muted, textTransform: labelCase }}>{label}</p>;
  const rows = (list: Rec[], isV: boolean) => <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: L.gap }}>{list.map((r) => row(r, isV))}</div>;

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      <div aria-hidden style={{ width: 84, height: 84, borderRadius: picRadius, background: `linear-gradient(160deg, hsl(${hue} 50% 70%), hsl(${hue} 45% 58%))`, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 700, boxSizing: "border-box", border: t.picture.ring ? "5px solid #FFFFFF" : t.picture.outline ? `1.5px solid ${t.picture.outline}` : undefined, boxShadow: t.picture.glow ? `0 0 18px ${rgba(t.picture.glow, 0.45)}` : undefined }}>{initials(handle)}</div>
      <p style={{ margin: "18px 0 0", fontSize: 25, fontWeight: 700, letterSpacing: "-0.02em", color: t.text, textShadow: "var(--glow)", wordBreak: "break-word" }}>{handle}</p>
      <div style={{ marginTop: 8, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15, fontWeight: 500, color: t.text }}>
        <Seal size={18} fill={t.sovereign.fill} outline={t.sovereign.outline} /> {data.sovereign ? "Sovereign" : "Registered"}
      </div>
      {note ? <p style={{ margin: "12px 0 0", fontSize: 16, color: muted, maxWidth: 340 }}>{note.value[0]}</p> : null}

      {paySheet ? (
        <button type="button" onClick={() => setPayOpen(true)} style={{ alignSelf: "stretch", marginTop: 24, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 56, borderRadius: L.radius, background: t.pay.fill, color: t.pay.text, border: t.pay.borderColor ? `${t.pay.borderWidth}px solid ${t.pay.borderColor}` : "0", boxShadow: payShadow, fontSize: 17, fontWeight: 600, cursor: "pointer" }}>
          <Bolt color={t.pay.text} size={17} /> Pay {local}
        </button>
      ) : null}
      {payOpen && paySheet ? <PaySheet pay={paySheet} onClose={() => setPayOpen(false)} /> : null}

      {loading && links.length ? <>{heading("Accounts")}{rows(links, false)}</> : null}
      {verified.length ? <>{heading("Verified accounts")}{rows(verified, true)}</> : null}
      {others.length ? <>{heading("Other links")}{rows(others, false)}</> : null}

      <p style={{ margin: "30px 0 0", fontSize: 13, color: muted, wordBreak: "break-word" }}>nacho.io/{handle}</p>
      <ShareBridge onShare={share} />
    </div>
  );
}

function ShareBridge({ onShare }: { onShare: () => void }) {
  useEffect(() => {
    const btn = document.getElementById("profile-share");
    if (!btn) return;
    btn.addEventListener("click", onShare);
    return () => btn.removeEventListener("click", onShare);
  }, [onShare]);
  return null;
}
