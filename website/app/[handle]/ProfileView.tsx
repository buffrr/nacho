"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import qrcode from "qrcode-generator";
import { recordMeta, glyphBackground, displayValue, type RecordMeta } from "@/lib/records";
import { Icon } from "@/lib/icons";
import type { Tokens } from "@/lib/theme/theme";
import type { Data, Rec } from "../ProfileCard";
import { ThemedProfile } from "./ThemedProfile";

// Faithful port of the profile redesign mockup (nacho-profile-redesign).
// Mobile-first card layout. Accounts are verified SERVER-SIDE (the authoritative
// libveritas crossverify, cached) via /api/verify; this view renders "checking"
// until the outcomes arrive, then splits them into Verified vs Other.

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const CARD_SHADOW = "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)";
const ACCENT = "#E66C1A";
const GREEN = "#23995A";

type Outcome =
  | { status: "verified"; platform: string; account: string; source: string; via: "platform" | "notary"; accountId: string | null }
  | { status: "failed"; reason: string; message: string; found?: string }
  | { status: "unavailable"; message: string };

const recordId = (r: { type: string; key: string; value: string[] }) => `${r.type}:${r.key}:${r.value[0] ?? ""}`;

// Avatar helpers (local so this client component doesn't pull in the server-side
// ProfileCard module graph).
const HUES = [251, 220, 195, 170, 145, 120, 280, 310, 340, 5];
function hueFor(s: string): number {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return HUES[h % HUES.length];
}
const initials = (h: string) => h.split("@")[0].replace(/^@/, "").slice(0, 2) || "@";

function Seal({ size = 16, fill = ACCENT, check = 2, delay, outline, tick = "#FFFFFF" }: { size?: number; fill?: string; check?: number; delay?: string; outline?: string | null; tick?: string }) {
  const os = outline ? { stroke: outline, strokeWidth: 1.4 } : {};
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ flex: `0 0 ${size}px`, ...(delay ? { animation: `nachoPop 0.4s ${delay} both` } : {}) }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} {...os} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" {...os} />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke={tick} strokeWidth={check} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ago(sec: number): string {
  const d = Math.floor(Date.now() / 1000) - sec;
  if (d < 90) return "just now";
  if (d < 3600) return `${Math.round(d / 60)}m ago`;
  if (d < 86400) return `${Math.round(d / 3600)}h ago`;
  if (d < 2592000) return `${Math.round(d / 86400)}d ago`;
  return `${Math.round(d / 2592000)}mo ago`;
}
const short = (v: string) => (v.length <= 20 ? v : `${v.slice(0, 10)}…${v.slice(-6)}`);

function Glyph({ meta, size = 30 }: { meta: RecordMeta; size?: number }) {
  return (
    <span aria-hidden="true" style={{ flex: `0 0 ${size}px`, height: size, borderRadius: 8, background: glyphBackground(meta), color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon name={meta.icon} size={Math.round(size / 2)} />
    </span>
  );
}

// Human proof lines from the verified outcome + record.
function proofFor(r: Rec, meta: RecordMeta, handle: string, o: Extract<Outcome, { status: "verified" }>) {
  const account = o.account || r.value[0];
  const platform = meta.label.replace(/ (address|offer|key|fingerprint)$/i, "");
  const tweet = r.value.find((v) => v.startsWith("tweet:"))?.slice(6);
  const where =
    o.source === "post" ? `${account} posted a proof on ${platform} that names ${handle}.`
    : o.source === "well_known" ? `${account} serves a /.well-known/spaces.txt that names ${handle}.`
    : o.source === "handle_field" ? `${account}'s profile names ${handle}.`
    : o.via === "notary" ? `A notary confirmed ${account} for ${handle}.`
    : `${account}'s ${o.source.replace(/_/g, " ")} names ${handle}.`;
  // Point "View proof" at the actual back-link: the tweet, the /.well-known file
  // for a website, otherwise the account's profile (where the handle appears).
  const wellKnown =
    o.source === "well_known"
      ? new URL("/.well-known/spaces.txt", /^https?:\/\//i.test(r.value[0]) ? r.value[0] : `https://${r.value[0]}`).toString()
      : null;
  const url =
    r.key === "x" && tweet
      ? `https://x.com/${account.replace(/^@/, "")}/status/${tweet}`
      : wellKnown ?? (meta.href ? meta.href(r.value[0]) : "#");
  return {
    account,
    out: `${handle} lists ${account} as its ${platform} account.`,
    back: where,
    // A viewer can follow this to confirm the back-link themselves.
    cta: o.via === "notary" ? "" : "View proof",
    url,
  };
}

function Qr({ text, size = 176 }: { text: string; size?: number }) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const pad = 2;
  const total = n + pad * 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + pad},${r + pad}h1v1h-1z`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${total} ${total}`} aria-hidden="true">
      <rect width={total} height={total} rx="2" fill="#ffffff" />
      <path d={d} fill="#1c1917" />
    </svg>
  );
}

// A theme in effect (anything but base nacho) renders the faithful themed
// layouts; the default below is the original centred-card profile.
export function ProfileView({ data, t }: { data: Data; t: Tokens }) {
  if (!t.isDefault) return <ThemedProfile data={data} t={t} />;
  return <DefaultProfile data={data} t={t} />;
}

function DefaultProfile({ data, t }: { data: Data; t: Tokens }) {
  const handle = data.handle;
  const local = handle.split("@")[0].replace(/^@/, "");
  const hue = hueFor(handle);
  const surface = "#FFFFFF";
  const muted = "#6F6860";
  const hair = "#F1ECE5";
  const cardShadow = CARD_SHADOW;
  const sealOutline = t.seal.outline;
  const labelCase = t.labels === "lower" ? "lowercase" : t.labels === "upper" ? "uppercase" : undefined;
  const recs = data.records ?? [];
  const metaOf = (r: Rec) => recordMeta(r.type, r.key);

  const note = recs.find((r) => r.key === "note" || r.key === "notes");
  const payRec = recs.find((r) => metaOf(r).pay);
  const payMeta = payRec ? metaOf(payRec) : null;
  const payUri = payRec && payMeta?.pay ? payMeta.pay(payRec.value[0]) : null;
  const payKind = payRec?.key === "ln" ? "Lightning" : payRec?.key === "sp" ? "Silent payment" : "Bitcoin";

  const links = recs.filter((r) => metaOf(r).href && r !== note);
  const usedBase = new Set<Rec>([note, payRec].filter(Boolean) as Rec[]);
  const tech = recs.filter((r) => !usedBase.has(r) && !links.includes(r));

  // Server-side verification outcomes (null = still checking).
  const [outcomes, setOutcomes] = useState<Record<string, Outcome> | null>(null);
  useEffect(() => {
    let abort = false;
    fetch(`/api/verify?handle=${encodeURIComponent(handle)}`)
      .then((r) => r.json())
      .then((d) => { if (!abort) setOutcomes((d?.outcomes as Record<string, Outcome>) ?? {}); })
      .catch(() => { if (!abort) setOutcomes({}); });
    return () => { abort = true; };
  }, [handle]);

  const loading = outcomes === null;
  const verifiedOf = (r: Rec) => {
    const o = outcomes?.[recordId(r)];
    return o && o.status === "verified" ? o : null;
  };
  const verified = loading ? [] : links.filter((r) => verifiedOf(r));
  const others = loading ? [] : links.filter((r) => !verifiedOf(r));

  // Highlight auto-cycle through the verified rows (starts once verified, stops
  // on scroll). Kept in refs so it only arms once.
  const [auto, setAuto] = useState(-1);
  const [hover, setHover] = useState<number | null>(null);
  const [proof, setProof] = useState<number | null>(null);
  const [openTech, setOpenTech] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const armed = useRef(false);
  const stopped = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stop = () => {
    if (stopped.current) return;
    stopped.current = true;
    timers.current.forEach(clearTimeout);
    setAuto(-1);
  };
  useEffect(() => {
    if (loading || verified.length === 0 || armed.current) return;
    armed.current = true;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    window.addEventListener("scroll", stop, { passive: true });
    const order = [...verified.map((_, i) => i), -1];
    let k = -1;
    const tick = () => {
      if (stopped.current) return;
      k += 1;
      const f = order[k];
      setAuto(f);
      if (f === -1) { stopped.current = true; return; }
      timers.current.push(setTimeout(tick, 2600));
    };
    timers.current.push(setTimeout(tick, 1100));
    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener("scroll", stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, verified.length]);

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : `https://nacho.io/${handle}`;
    try {
      if (navigator.share) await navigator.share({ title: handle, url });
      else await navigator.clipboard.writeText(url);
    } catch { /* cancelled */ }
  };

  const rowStyle = (on: boolean, dim: boolean): CSSProperties => ({
    position: "relative",
    zIndex: on ? 2 : 1,
    display: "flex",
    alignItems: "center",
    padding: "0 4px 0 14px",
    borderRadius: 16,
    background: surface,
    transform: on ? "scale(1.045)" : "scale(1)",
    boxShadow: on ? "0 14px 34px 0 rgba(70, 45, 20, 0.15), 0 0 0 1px rgba(70, 45, 20, 0.05)" : "0 0 0 0 rgba(70, 45, 20, 0)",
    opacity: dim ? 0.45 : 1,
    transition: `transform 0.7s ${EASE}, box-shadow 0.7s ease, opacity 0.7s ease`,
  });

  const accountRow = (r: Rec, right: React.ReactNode, highlight = false) => {
    const meta = metaOf(r);
    return (
      <a href={meta.href!(r.value[0])} target="_blank" rel="noopener noreferrer" style={{ flex: "1 1 auto", minWidth: 0, display: "flex", alignItems: "center", gap: 12, minHeight: 56, textDecoration: "none", color: t.text }}>
        <Glyph meta={meta} />
        <span style={{ fontSize: 16, fontWeight: 500 }}>{meta.label}</span>
        <span style={{ marginLeft: "auto", fontSize: 15, color: highlight ? "#1C1917" : "#6F6860", transition: "color 0.5s ease", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 160 }}>{short(displayValue(r.key, r.value[0]))}</span>
        {right}
      </a>
    );
  };

  return (
    <>
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <div aria-hidden="true" style={{ width: 88, height: 88, borderRadius: t.picture.radius === "50%" ? "50%" : t.picture.radius, background: `linear-gradient(160deg, hsl(${hue} 50% 70%), hsl(${hue} 45% 58%))`, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 600, letterSpacing: "-0.03em", border: t.picture.ring ? "4px solid #FFFFFF" : t.picture.outline ? `1.5px solid ${t.picture.outline}` : undefined, boxShadow: t.picture.glow ? `0 0 18px ${t.picture.glow}73` : undefined }}>{initials(handle)}</div>
        <h1 style={{ margin: "16px 0 0", fontSize: 28, lineHeight: 1.15, fontWeight: 700, letterSpacing: "-0.03em", wordBreak: "break-word", textShadow: "var(--glow)" }}>{handle}</h1>
        <div style={{ marginTop: 8, display: "inline-flex", alignItems: "center", gap: 5, color: t.accent ?? "#197A43", fontSize: 15, fontWeight: 600 }}>
          <Seal size={18} fill={t.sovereign.fill} outline={t.sovereign.outline} /> {data.sovereign ? "Sovereign" : "Registered"}
        </div>
        {verified.length > 0 ? (
          <p style={{ margin: "10px 0 0", display: "inline-flex", alignItems: "center", gap: 5, fontSize: 14, lineHeight: "22px", color: muted }}>
            {verified.length} account{verified.length === 1 ? "" : "s"} link back to this handle <Seal size={15} fill={t.seal.fill} outline={sealOutline} tick={t.seal.tick} check={2.2} />
          </p>
        ) : null}
        {note ? <p style={{ margin: "16px 0 0", fontSize: 16, lineHeight: 1.5, color: muted, maxWidth: 340 }}>{note.value[0]}</p> : null}
      </section>

      {/* ── Pay ───────────────────────────────────────────────────────── */}
      {payRec && payUri ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ background: surface, borderRadius: 22, boxShadow: cardShadow, display: "flex", alignItems: "center", padding: "0 8px 0 14px" }}>
            <a href={payUri} style={{ flex: "1 1 auto", minWidth: 0, display: "flex", alignItems: "center", gap: 12, minHeight: 68, textDecoration: "none", color: t.text }}>
              <span aria-hidden="true" style={{ flex: "0 0 40px", height: 40, borderRadius: "50%", background: ACCENT, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name={payMeta!.icon} size={18} />
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>Pay {local}</span>
                <span style={{ fontSize: 13, color: muted }}>{payKind} · opens your wallet</span>
              </span>
            </a>
            <button type="button" aria-label="Show payment QR code" onClick={() => setQrOpen((o) => !o)} style={{ flex: "0 0 44px", height: 44, border: 0, borderRadius: "50%", background: "transparent", color: qrOpen ? "#1C1917" : "#6F6860", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.5" /><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.5" /><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.5" /><path d="M14 14h3v3M20.5 14v.01M14 20.5h.01M17.5 20.5h3v-3" /></svg>
            </button>
          </div>
          {qrOpen ? (
            <div style={{ background: surface, borderRadius: 22, boxShadow: cardShadow, padding: 20, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, animation: "nachoRise 0.25s both" }}>
              <Qr text={payUri} />
              <span style={{ fontSize: 12.5, color: muted, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{short(payRec.value[0])}</span>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* ── Accounts (checking) ───────────────────────────────────────── */}
      {loading && links.length > 0 ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "0 16px" }}>
            <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: muted }}>Accounts</h2>
            <span style={{ fontSize: 13, color: muted }}>Checking…</span>
          </div>
          <div style={{ background: surface, borderRadius: 22, boxShadow: cardShadow, padding: "4px 0" }}>
            {links.map((r, i) => (
              <div key={i}>
                <div style={{ display: "flex", alignItems: "center", padding: "0 14px" }}>
                  {accountRow(r, <span aria-hidden="true" style={{ marginLeft: 8, width: 22, height: 22, borderRadius: "50%", background: "#EFE9E1", flex: "0 0 22px", animation: "nachoRise 0.6s ease-in-out infinite alternate" }} />)}
                </div>
                {i < links.length - 1 ? <div aria-hidden="true" style={{ height: 1, background: hair, marginLeft: 56 }} /> : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* ── Verified accounts ─────────────────────────────────────────── */}
      {verified.length > 0 ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "0 16px" }}>
            <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: muted }}>Verified accounts</h2>
            <span style={{ fontSize: 13, color: muted }}>Each one links back</span>
          </div>
          <div style={{ background: surface, borderRadius: 22, boxShadow: cardShadow, padding: "4px 0" }}>
            {verified.map((r, i) => {
              const meta = metaOf(r);
              const o = verifiedOf(r)!;
              const on = hover !== null ? hover === i : auto === i;
              const dim = hover === null && auto !== -1 && !on;
              const p = proofFor(r, meta, handle, o);
              const open = proof === i;
              return (
                <div key={i}>
                  <div onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={rowStyle(on, dim)}>
                    {accountRow(r, null, on)}
                    <button type="button" aria-pressed={open} aria-label={`How ${r.value[0]} is verified`} onClick={() => setProof(open ? null : i)} style={{ flex: "0 0 48px", height: 48, border: 0, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
                      <span style={{ width: 34, height: 34, borderRadius: "50%", background: open ? "#FCE8D8" : "transparent", transition: "background 0.3s ease", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Seal size={22} fill={t.seal.fill} outline={sealOutline} tick={t.seal.tick} delay={`${0.3 + i * 0.12}s`} />
                      </span>
                    </button>
                  </div>
                  {open ? (
                    <div style={{ margin: "4px 8px 8px", padding: "18px 16px 16px", borderRadius: 16, background: "#FBF6EF", display: "flex", flexDirection: "column", gap: 16, animation: "nachoRise 0.25s both" }}>
                      <div style={{ display: "flex", alignItems: "center" }}>
                        <span style={{ flex: "0 1 auto", minWidth: 0, display: "inline-flex", alignItems: "center", gap: 5, height: 34, padding: "0 12px 0 8px", borderRadius: 999, background: surface, boxShadow: "0 0 0 1px #EDE5DA", fontSize: 13, fontWeight: 600 }}><Seal fill={GREEN} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{handle}</span></span>
                        <span aria-hidden="true" style={{ flex: "1 1 48px", minWidth: 48, display: "flex", alignItems: "center" }}>
                          <span style={{ flex: "1 1 0", height: 2, borderRadius: 2, background: ACCENT, transformOrigin: "left center", animation: "nachoGrow 0.45s 0.15s both ease-out" }} />
                          <Seal size={26} fill={t.seal.fill} outline={sealOutline} tick={t.seal.tick} delay="0.55s" />
                          <span style={{ flex: "1 1 0", height: 2, borderRadius: 2, background: ACCENT, transformOrigin: "right center", animation: "nachoGrow 0.45s 0.15s both ease-out" }} />
                        </span>
                        <span style={{ flex: "0 1 auto", minWidth: 0, display: "inline-flex", alignItems: "center", height: 34, padding: "0 12px", borderRadius: 999, background: surface, boxShadow: "0 0 0 1px #EDE5DA", fontSize: 13, fontWeight: 600 }}><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.account}</span></span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14, lineHeight: 1.45, color: muted }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", animation: "nachoRise 0.3s 0.2s both" }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 16px", marginTop: 2 }}><path d="M4 12h15M13.5 6.5L19 12l-5.5 5.5" /></svg><span>{p.out}</span></div>
                        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", animation: "nachoRise 0.3s 0.35s both" }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 16px", marginTop: 2 }}><path d="M20 12H5M10.5 6.5L5 12l5.5 5.5" /></svg><span>{p.back}</span></div>
                      </div>
                      {p.cta ? (
                        <a href={p.url} target="_blank" rel="noopener noreferrer" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, margin: "-8px 0 -10px", fontSize: 14, fontWeight: 600, textDecoration: "none" }}><span>{p.cta}</span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17L17 7M9 7h8v8" /></svg></a>
                      ) : null}
                    </div>
                  ) : null}
                  {i < verified.length - 1 ? <div aria-hidden="true" style={{ height: 1, background: hair, marginLeft: 56 }} /> : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* ── Other links ───────────────────────────────────────────────── */}
      {others.length > 0 ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "0 16px" }}>
            <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: muted, textTransform: labelCase }}>Other links</h2>
            <span style={{ fontSize: 13, color: muted }}>Not confirmed</span>
          </div>
          <div style={{ background: surface, borderRadius: 22, boxShadow: cardShadow, overflow: "hidden" }}>
            {others.map((r, i) => {
              const meta = metaOf(r);
              return (
                <a key={i} href={meta.href!(r.value[0])} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 56, padding: "0 18px 0 14px", textDecoration: "none", color: t.text, boxShadow: i > 0 ? `inset 0 1px 0 ${hair}` : undefined }}>
                  <Glyph meta={meta} />
                  <span style={{ fontSize: 16, fontWeight: 500 }}>{meta.label}</span>
                  <span style={{ marginLeft: "auto", minWidth: 0, fontSize: 15, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{short(displayValue(r.key, r.value[0]))}</span>
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 14px" }}><path d="M7 17L17 7M9 7h8v8" /></svg>
                </a>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* ── Technical details ─────────────────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <button type="button" onClick={() => setOpenTech((o) => !o)} aria-expanded={openTech} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 14px", border: 0, background: "transparent", color: muted, font: "inherit", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
          <span>Technical details</span>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: openTech ? "rotate(180deg)" : "none", transition: "transform 0.2s ease" }}><path d="M6 9l6 6 6-6" /></svg>
        </button>
        {openTech ? (
          <dl style={{ alignSelf: "stretch", margin: 0, padding: 16, borderRadius: 22, background: surface, boxShadow: cardShadow, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 20, rowGap: 12, fontSize: 13, animation: "nachoRise 0.25s both" }}>
            {data.pubkey ? <><dt style={{ color: muted }}>Public key</dt><dd style={DD}>{short(data.pubkey)}</dd></> : null}
            {data.numId ? <><dt style={{ color: muted }}>Num ID</dt><dd style={DD}>{short(data.numId)}</dd></> : null}
            {tech.map((r, i) => (
              <span key={i} style={{ display: "contents" }}><dt style={{ color: muted }}>{metaOf(r).label}</dt><dd style={DD}>{short(r.value[0])}</dd></span>
            ))}
            {data.anchor ? <><dt style={{ color: muted }}>Anchored</dt><dd style={{ margin: 0, textAlign: "right" }}>Block {data.anchor.toLocaleString()}</dd></> : null}
            {data.updatedAt ? <><dt style={{ color: muted }}>Updated</dt><dd style={{ margin: 0, textAlign: "right" }}>{ago(data.updatedAt)}</dd></> : null}
          </dl>
        ) : null}
      </section>

      <ShareBridge onShare={share} />
    </>
  );
}

const DD: CSSProperties = { margin: 0, textAlign: "right", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

function ShareBridge({ onShare }: { onShare: () => void }) {
  useEffect(() => {
    const btn = document.getElementById("profile-share");
    if (!btn) return;
    btn.addEventListener("click", onShare);
    return () => btn.removeEventListener("click", onShare);
  }, [onShare]);
  return null;
}
