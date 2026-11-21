"use client";

// "Look who's here" — an auto-scrolling carousel of compact profile cards, one
// per theme, so the landing shows the themes in use. Each card is a tiny
// token-driven profile (resolve() → the same tokens the real page uses), so the
// cards stay true to the themes without re-describing them.
import { resolve, type ThemeRecord, type Tokens } from "@/lib/theme/theme";
import { recordMeta, glyphBackground } from "@/lib/records";
import { Icon } from "@/lib/icons";

type Demo = { handle: string; record: ThemeRecord };

// Six handles across the four bases plus two custom themes (Dusk, Mint).
const DEMOS: Demo[] = [
  { handle: "mike@bitcoin", record: { v: 1, base: "nacho" } },
  { handle: "curious@bitcoin", record: { v: 1, base: "pop" } },
  { handle: "robin@bitcoin", record: { v: 1, base: "amber" } },
  { handle: "andrew@bitcoin", record: { v: 1, base: "nacho", bg: "dusk", font: "lexend", links: { shape: "round", style: "fill" }, pay: "#FFD25A", picture: { ring: true } } },
  { handle: "tabconf@bitcoin", record: { v: 1, base: "nacho", bg: "#CFE8DC", links: { style: "hard", icons: "outline" } } },
  { handle: "buffrr@bitcoin", record: { v: 1, base: "terminal" } },
];
const LINK_KEYS = ["x", "github", "website"] as const;

const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; };
const lighten = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); const m = (x: number) => Math.round(x + (255 - x) * a); return `#${((m((n >> 16) & 255) << 16) | (m((n >> 8) & 255) << 8) | m(n & 255)).toString(16).padStart(6, "0")}`; };
const clip = (c: number) => `polygon(${c}px 0,calc(100% - ${c}px) 0,100% ${c}px,100% calc(100% - ${c}px),calc(100% - ${c}px) 100%,${c}px 100%,0 calc(100% - ${c}px),0 ${c}px)`;
const initials = (h: string) => h.split("@")[0].slice(0, 2);
const local = (h: string) => h.split("@")[0];
const bgCss = (t: Tokens) => {
  const g = t.background.gradient;
  if (t.background.radial) return "radial-gradient(110% 80% at 50% 36%, #221405 0%, #130A03 58%, #090501 100%)";
  return g ? `linear-gradient(${g.angle}deg, ${g.from} 0%, ${g.to} ${g.toStop * 100}%)` : t.background.color;
};

function Seal({ size = 16, fill, tick = "#FFFFFF", outline }: { size?: number; fill: string; tick?: string; outline?: string | null }) {
  const os = outline ? { stroke: outline, strokeWidth: 1.4 } : {};
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ flex: `0 0 ${size}px` }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} {...os} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" {...os} />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke={tick} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function Bolt({ color, size = 13 }: { color: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flex: `0 0 ${size}px` }}><path d="M13.5 2L5 13.5h5.5L9.5 22 19 10h-6z" /></svg>;
}

function linkValue(key: string, name: string) {
  return key === "x" ? `@${name}` : key === "website" ? `${name}.dev` : name;
}

function Card({ handle, record }: Demo) {
  const t = resolve(record);
  const name = local(handle);
  const accent = t.accent ?? t.text;
  const links = LINK_KEYS.map((key) => ({ key, meta: recordMeta("txt", key), value: linkValue(key, name) }));
  const face: React.CSSProperties = { position: "relative", width: 248, height: 372, boxSizing: "border-box", borderRadius: 26, overflow: "hidden", background: bgCss(t), color: t.text, fontFamily: t.font.css, textDecoration: "none" };

  // ── Terminal ──────────────────────────────────────────────────────────
  if (t.details === "terminal") {
    const dim = rgba(accent, 0.62);
    const val = lighten(accent, 0.55);
    return (
      <span className="hs-face" style={{ ...face, padding: "22px 14px 14px", display: "flex", flexDirection: "column", alignItems: "flex-start", textShadow: `0 0 8px ${rgba(accent, 0.45)}` }}>
        <span className="hs-scan" aria-hidden />
        <span style={{ position: "relative", width: 46, height: 46, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 600, color: accent }}>
          <span className="hs-wob" aria-hidden style={{ inset: 0, borderRadius: 9, border: `1.5px solid ${accent}` }} />{initials(handle)}
        </span>
        <p style={{ margin: "14px 0 0", fontSize: 16, fontWeight: 600, color: accent }}>{"> "}{handle}<span className="hs-cursor">█</span></p>
        <div style={{ marginTop: 5, fontSize: 12, color: accent }}>[ sovereign ]</div>
        <div style={{ position: "relative", alignSelf: "stretch", marginTop: 14, display: "flex", alignItems: "center", gap: 8, minHeight: 40, padding: "0 12px", fontSize: 13, fontWeight: 600, color: t.pay.text, background: t.pay.fill, borderRadius: 8 }}><Bolt color={t.pay.text} /> $ pay {name}</div>
        <p style={{ margin: "16px 0 8px", fontSize: 11, color: dim }}>## verified accounts</p>
        <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: 8 }}>
          {links.map((l) => (
            <span key={l.key} style={{ position: "relative", display: "flex", alignItems: "center", gap: 8, minHeight: 38, padding: "0 8px 0 12px" }}>
              <span className="hs-wob" aria-hidden style={{ inset: 0, borderRadius: 9, border: `1.5px solid ${accent}` }} />
              <span style={{ fontSize: 13, color: accent }}>{l.meta.label.toLowerCase()}</span>
              <span style={{ marginLeft: "auto", fontSize: 12, color: val, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.value}</span>
              <Seal size={16} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} />
            </span>
          ))}
        </div>
      </span>
    );
  }

  // ── Amber ─────────────────────────────────────────────────────────────
  if (t.details === "amber") {
    const head = lighten(accent, 0.42);
    const rule = rgba(accent, 0.65);
    const Bracket = () => (
      <div style={{ position: "relative", display: "flex", alignItems: "flex-start" }}>
        <span aria-hidden style={{ flex: "0 0 9px", height: 8, boxSizing: "border-box", opacity: 0.8, borderTop: `1px solid ${accent}`, borderLeft: `1px solid ${accent}` }} />
        <span aria-hidden style={{ flex: "1 1 auto", height: 1, background: accent, opacity: 0.8 }} />
        <span aria-hidden style={{ flex: "0 0 9px", height: 8, boxSizing: "border-box", opacity: 0.8, borderTop: `1px solid ${accent}`, borderRight: `1px solid ${accent}` }} />
      </div>
    );
    return (
      <span className="hs-face" style={{ ...face, padding: "16px 14px 14px", display: "flex", flexDirection: "column", textShadow: `0 0 8px ${rgba(accent, 0.4)}` }}>
        <span className="hs-scan hs-scan--amber" aria-hidden />
        <Bracket />
        <div style={{ position: "relative", marginTop: 16, display: "flex", alignItems: "center", gap: 12 }}>
          <span aria-hidden style={{ flex: "0 0 50px", height: 50, boxSizing: "border-box", borderRadius: "50%", border: `1.5px solid ${accent}`, boxShadow: `0 0 12px ${rgba(accent, 0.25)}, inset 0 0 12px ${rgba(accent, 0.12)}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 600, color: head }}>{initials(handle)}</span>
          <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 17, fontWeight: 600, color: head, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{handle}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12 }}><span aria-hidden style={{ width: 8, height: 8, borderRadius: "50%", background: accent, boxShadow: `0 0 8px ${accent}` }} />Sovereign</span>
          </span>
        </div>
        <span style={{ position: "relative", marginTop: 16, filter: `drop-shadow(0 0 7px ${rgba(accent, 0.35)})` }}>
          <span style={{ clipPath: clip(6), background: t.pay.fill, minHeight: 44, padding: "0 16px", display: "flex", alignItems: "center", gap: 10, color: t.pay.text, fontSize: 15, fontWeight: 600 }}>
            <span aria-hidden style={{ width: 0, height: 0, borderTop: "5px solid transparent", borderBottom: "5px solid transparent", borderLeft: `8px solid ${t.pay.text}` }} /> Pay {name}
          </span>
        </span>
        <div style={{ position: "relative", margin: "18px 0 10px", display: "flex", alignItems: "center", gap: 10, fontSize: 11, letterSpacing: "0.04em", textTransform: "uppercase" }}>
          <span>Verified</span><span aria-hidden style={{ flex: "1 1 auto", height: 1, background: rule }} /><span>[{links.length}]</span>
        </div>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 6 }}>
          {links.map((l) => (
            <span key={l.key} style={{ clipPath: clip(6), background: rgba(accent, 0.85), padding: 1.5 }}>
              <span style={{ clipPath: clip(6), background: "#160D05", minHeight: 42, padding: "0 10px 0 8px", display: "flex", alignItems: "center", gap: 10, boxSizing: "border-box" }}>
                <span aria-hidden style={{ flex: "0 0 28px", width: 28, height: 28, boxSizing: "border-box", border: `1.5px solid ${accent}`, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", color: accent }}><Icon name={l.meta.icon} size={15} /></span>
                <span style={{ fontSize: 14, fontWeight: 600, color: head }}>{l.meta.label}</span>
                <span style={{ marginLeft: "auto", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.value}</span>
                <Seal size={18} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} />
              </span>
            </span>
          ))}
        </div>
      </span>
    );
  }

  // ── Centred (nacho / pop / custom) ──────────────────────────────────────
  const L = t.link;
  const dark = t.dark;
  const muted = dark ? "rgba(255,255,255,0.6)" : "#6F6860";
  const payShadow = t.pay.shadow === "hard" ? `0 4px 0 ${t.pay.shadowColor}` : t.pay.shadow === "soft" ? "0 1px 2px rgba(0,0,0,0.05), 0 6px 18px rgba(0,0,0,0.12)" : "none";
  const linkShadow = L.shadow === "hard" ? `0 4px 0 ${L.shadowColor}` : L.shadow === "soft" ? "0 1px 2px rgba(70,45,20,0.05), 0 6px 18px rgba(70,45,20,0.06)" : "none";
  const picRadius = t.picture.radius === "50%" ? "50%" : t.picture.radius;
  return (
    <span className="hs-face" style={{ ...face, padding: "26px 16px 16px", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <span aria-hidden style={{ width: 56, height: 56, boxSizing: "border-box", borderRadius: picRadius, background: "linear-gradient(160deg, #9BA7E4, #7785D2)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 600, border: t.picture.ring ? "4px solid #FFFFFF" : t.picture.outline ? `1.5px solid ${t.picture.outline}` : undefined }}>{initials(handle)}</span>
      <p style={{ margin: "10px 0 0", fontSize: 18, fontWeight: 700, letterSpacing: "-0.03em", color: t.text }}>{handle}</p>
      <p style={{ margin: "4px 0 0", display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: t.accent ?? "#197A43" }}><Seal size={13} fill={t.sovereign.fill} outline={t.sovereign.outline} /> Sovereign</p>
      {t.isDefault ? (
        <span style={{ alignSelf: "stretch", marginTop: 16, display: "flex", alignItems: "center", gap: 10, minHeight: 48, padding: "0 12px", boxSizing: "border-box", borderRadius: 16, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70,45,20,0.05), 0 6px 18px rgba(70,45,20,0.06)", color: "#1C1917" }}>
          <span aria-hidden style={{ flex: "0 0 26px", width: 26, height: 26, borderRadius: "50%", background: "#E66C1A", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Bolt color="#fff" size={12} /></span>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Pay {name}</span>
        </span>
      ) : (
        <span style={{ alignSelf: "stretch", marginTop: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, boxSizing: "border-box", borderRadius: L.radius, background: t.pay.fill, color: t.pay.text, border: t.pay.borderColor ? `${t.pay.borderWidth}px solid ${t.pay.borderColor}` : undefined, boxShadow: payShadow, fontSize: 14, fontWeight: 600 }}><Bolt color={t.pay.text} size={14} /> Pay {name}</span>
      )}
      <div style={{ alignSelf: "stretch", marginTop: 16, display: "flex", flexDirection: "column", gap: L.gap }}>
        {links.map((l) => (
          <span key={l.key} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40, padding: "0 10px 0 10px", boxSizing: "border-box", borderRadius: L.radius, background: L.fill ?? "transparent", color: L.text, border: L.borderColor ? `${L.borderWidth}px solid ${L.borderColor}` : undefined, boxShadow: linkShadow }}>
            {t.icons === "none" ? null : t.icons === "outline" ? (
              <span aria-hidden style={{ flex: "0 0 26px", width: 26, height: 26, boxSizing: "border-box", border: `1.5px solid ${L.text}`, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", color: L.text }}><Icon name={l.meta.icon} size={14} /></span>
            ) : (
              <span aria-hidden style={{ flex: "0 0 26px", width: 26, height: 26, borderRadius: 7, background: glyphBackground(l.meta), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name={l.meta.icon} size={14} /></span>
            )}
            <span style={{ fontSize: 13, fontWeight: 600 }}>{l.meta.label}</span>
            <span style={{ marginLeft: "auto", fontSize: 12, color: dark ? rgba(L.text, 0.7) : muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.value}</span>
            <Seal size={16} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} />
          </span>
        ))}
      </div>
    </span>
  );
}

export function HandleShowcase({ contentStyle }: { contentStyle?: React.CSSProperties }) {
  // Duplicate the deck so the marquee loops seamlessly (translateX 0 → -50%).
  const deck = [...DEMOS, ...DEMOS];
  return (
    <section id="themes" style={{ width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 28 }}>
      <div style={{ ...contentStyle, padding: "0 24px", display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px 40px" }}>
        <div style={{ maxWidth: 560 }}>
          <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Look who&apos;s here</h2>
          <p style={{ margin: "10px 0 0", fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>More than 600 people already own their address.</p>
        </div>
        <a href="/pricing" style={{ display: "inline-flex", alignItems: "center", height: 52, padding: "0 24px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 16, fontWeight: 600, textDecoration: "none" }}>Get your name</a>
      </div>

      {/* wobble displacement filters for the terminal card outlines */}
      <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          {[3, 10, 17, 24].map((seed, i) => (
            <filter key={i} id={`nacho-wq${i}`} x="-10%" y="-30%" width="120%" height="160%">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={seed} result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale={4} />
            </filter>
          ))}
        </defs>
      </svg>

      <div className="hs-view" role="region" aria-label="Pages people have made">
        <ul className="hs-deck">
          {deck.map((d, i) => (
            <li className="hs-card" key={i} aria-hidden={i >= DEMOS.length}>
              <Card handle={d.handle} record={d.record} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
