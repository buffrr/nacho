import type { CSSProperties } from "react";

// "Proof, not just links." — alice's page lists @alice, and @alice posts a proof
// naming alice@bitcoin. Only when both point at each other does it show verified.
// The arrows draw, the seal stamps, and an imposter with no proof stays grey.

function Seal({ size = 20, fill = "#E66C1A", tick = "#FFFFFF", cls }: { size?: number; fill?: string; tick?: string; cls?: string }) {
  return (
    <svg className={cls} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ overflow: "visible", flex: `0 0 ${size}px` }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke={tick} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
const XMark = ({ size = 15, color = "#FFFFFF" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 4l14 16M19 4L5 20" /></svg>
);
const Cross = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);

export function ProofSection({ contentStyle }: { contentStyle: CSSProperties }) {
  return (
    <section id="verified" style={{ ...contentStyle, padding: "0 24px", display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 640 }}>
        <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Proof, not just links.</h2>
        <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>Anyone can type a username onto a page. Here an account shows as verified only when it points back at you, and visitors can check every proof themselves.</p>
      </div>

      <div className="pf">
        {/* The handle lists @alice */}
        <div className="pfc pfc1" style={{ boxSizing: "border-box", borderRadius: 28, background: "#FFD25A", color: "#111111", fontFamily: "'Lexend', Inter, sans-serif", padding: "26px 22px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, boxShadow: "0 0 0 1px rgba(70, 45, 20, 0.07), 0 22px 48px rgba(70, 45, 20, 0.22)" }}>
          <span aria-hidden style={{ width: 62, height: 62, boxSizing: "border-box", borderRadius: "50%", background: "#EE5A5A", border: "4px solid #FFFFFF", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21, fontWeight: 600 }}>al</span>
          <span style={{ marginTop: 4, fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em" }}>alice@bitcoin</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 600 }}><Seal size={16} fill="#23995A" /> Sovereign</span>
          <span style={{ alignSelf: "stretch", marginTop: 14, display: "flex", alignItems: "center", gap: 12, minHeight: 54, padding: "0 12px 0 8px", boxSizing: "border-box", border: "2.5px solid #111111", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 5px 0 #111111" }}>
            <span aria-hidden style={{ flex: "0 0 34px", height: 34, borderRadius: "50%", background: "#111111", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><XMark /></span>
            <span style={{ fontSize: 16, fontWeight: 600 }}>X</span>
            <span style={{ marginLeft: "auto", fontSize: 15 }}>@alice</span>
            <Seal size={20} cls="pfsm" />
          </span>
        </div>

        {/* The crossing arrows + the stamp */}
        <div className="pfmid" aria-hidden>
          <svg className="pfarrows" viewBox="0 0 220 240" fill="none" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path className="pfa1" pathLength={1} d="M8 62 C 70 18, 150 18, 210 58" />
            <path className="pfh1" d="M196 44l15 14-20 5" />
            <path className="pfa2" pathLength={1} d="M212 178 C 150 222, 70 222, 10 182" />
            <path className="pfh2" d="M24 196l-15-14 20-5" />
          </svg>
          <span className="pfl pfl1">lists @alice</span>
          <span className="pfl pfl2">points back</span>
          <span className="pfring" />
          <span className="pfbig"><Seal size={84} /></span>
          <span className="pfl pfl3">Both sides agree</span>
        </div>

        {/* @alice posts the proof */}
        <div className="pfc pfc2" style={{ boxSizing: "border-box", borderRadius: 28, background: "#0B0D0B", color: "#FFFFFF", padding: "24px 22px", display: "flex", flexDirection: "column", gap: 14, boxShadow: "0 22px 48px rgba(20, 12, 4, 0.35)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span aria-hidden style={{ flex: "0 0 44px", height: 44, borderRadius: "50%", background: "linear-gradient(160deg, #9BA7E4, #7785D2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 600 }}>al</span>
            <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}>
              <span style={{ fontSize: 16, fontWeight: 700 }}>alice</span>
              <span style={{ fontSize: 14, color: "#8E948E" }}>@alice</span>
            </span>
            <span aria-hidden style={{ marginLeft: "auto", display: "inline-flex", opacity: 0.9 }}><XMark size={18} /></span>
          </span>
          <span style={{ fontSize: 18, lineHeight: 1.4 }}>Verifying myself: I am <strong style={{ fontWeight: 700 }}>alice@bitcoin</strong></span>
          <span style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", height: 32, padding: "0 12px", borderRadius: 8, border: "1.5px solid #39FF14", color: "#39FF14", textShadow: "0 0 8px rgba(57, 255, 20, 0.45)", fontFamily: "'IBM Plex Mono', ui-monospace, monospace", fontSize: 13 }}>nacho.io/alice@bitcoin</span>
        </div>
      </div>

      {/* The imposter with no proof stays unverified */}
      <div className="pffake">
        <span aria-hidden style={{ flex: "0 0 34px", height: 34, borderRadius: "50%", background: "#CFC7BD", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><XMark /></span>
        <span style={{ fontSize: 15, color: "#3D3833" }}><strong style={{ fontWeight: 600, color: "#1C1917" }}>@alice_real</strong> says it&apos;s alice too.</span>
        <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600, color: "#6F6860" }}>
          No proof. Not verified.
          <span aria-hidden style={{ width: 24, height: 24, borderRadius: "50%", background: "#1C1917", color: "#FFFFFF", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Cross /></span>
        </span>
      </div>
    </section>
  );
}
