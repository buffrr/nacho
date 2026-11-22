import type { CSSProperties } from "react";

// "Your page doesn't live with us." — the records are signed with the owner's
// keys and published to open relays, so any client (a browser, a terminal, any
// app) can read them. Dotted lines flow from the source pill to each reader.

function Seal({ size = 16, fill = "#E66C1A" }: { size?: number; fill?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ flex: `0 0 ${size}px` }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const CARD_LABEL: CSSProperties = { margin: 0, fontSize: 12, fontWeight: 600, letterSpacing: "0.02em", textTransform: "uppercase", color: "#9B9284" };

function tRow(label: string, value: string) {
  return (
    <div key={label} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
      <span style={{ color: "#6FAE6A" }}>{label}</span>
      <span style={{ marginLeft: "auto", color: "#B9FFB3", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</span>
      <Seal size={14} />
    </div>
  );
}

export function PortableSection({ contentStyle }: { contentStyle: CSSProperties }) {
  return (
    <section id="open" style={{ ...contentStyle, padding: "0 24px", display: "flex", flexDirection: "column", gap: 28 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 640 }}>
        <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Your page doesn&apos;t live with us.</h2>
        <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>Your records are signed with your keys and published to open relays, not kept on nacho&apos;s servers. nacho.io is one way to look at them — anyone can build another.</p>
      </div>

      <div className="opw">
        <span className="opsrc">
          <Seal size={16} fill="#23995A" />
          <strong style={{ fontWeight: 600 }}>alice@bitcoin</strong>
          <span style={{ color: "#A39B92" }}>signed records on open relays</span>
        </span>

        <svg className="oplines" viewBox="0 0 900 80" preserveAspectRatio="none" fill="none" stroke="#1C1917" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <path d="M450 0 C 450 50, 150 30, 150 80" vectorEffect="non-scaling-stroke" />
          <path d="M450 0 L 450 80" vectorEffect="non-scaling-stroke" />
          <path d="M450 0 C 450 50, 750 30, 750 80" vectorEffect="non-scaling-stroke" />
        </svg>

        <ul className="opcards">
          {/* In a browser */}
          <li className="opc opc1" style={{ background: "#FFFFFF", borderRadius: 24, boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 12px 32px rgba(70, 45, 20, 0.08)", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={CARD_LABEL}>In a browser</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8, height: 34, padding: "0 12px", borderRadius: 999, background: "#F3EEE6" }}>
              <span aria-hidden style={{ display: "inline-flex", gap: 4 }}>{[0, 1, 2].map((i) => <span key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "#C9BFB2" }} />)}</span>
              <span style={{ fontSize: 13, color: "#6F6860", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>nacho.io/alice@bitcoin</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 0 6px" }}>
              <span aria-hidden style={{ width: 52, height: 52, borderRadius: "50%", background: "linear-gradient(160deg, #9BA7E4, #7785D2)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 600 }}>al</span>
              <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em" }}>alice@bitcoin</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color: "#197A43" }}><Seal size={13} fill="#23995A" /> Sovereign</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "0 10px", borderRadius: 14, background: "#FBF6EF" }}>
              <span aria-hidden style={{ flex: "0 0 26px", width: 26, height: 26, borderRadius: 7, background: "#111111", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M5 4l14 16M19 4L5 20" /></svg>
              </span>
              <span style={{ fontSize: 14, fontWeight: 500 }}>X</span>
              <span style={{ marginLeft: "auto", fontSize: 13, color: "#6F6860" }}>@alice</span>
              <Seal size={16} />
            </div>
          </li>

          {/* In a terminal */}
          <li className="opc opc2" style={{ background: "#050805", color: "#B9FFB3", fontFamily: "'IBM Plex Mono', ui-monospace, monospace", borderRadius: 24, boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 12px 32px rgba(70, 45, 20, 0.08)", padding: "16px 16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={CARD_LABEL}>In a terminal</p>
            <p style={{ margin: 0, fontSize: 13, color: "#39FF14" }}>$ resolve alice@bitcoin<span className="hs-cursor">█</span></p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 2 }}>
              {tRow("x", "@alice")}
              {tRow("nostr", "npub1sn…dv9")}
              {tRow("website", "alice.com")}
            </div>
            <p style={{ margin: "auto 0 0", fontSize: 12, color: "#6FAE6A" }}>[ sovereign ] 3 proofs checked</p>
          </li>

          {/* Your app here */}
          <li className="opc opc3" style={{ borderRadius: 24, border: "1.5px dashed #C9BFB2", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10, padding: 20 }}>
            <span aria-hidden style={{ width: 44, height: 44, borderRadius: "50%", background: "#1C1917", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 500, lineHeight: 1 }}>+</span>
            <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em" }}>Your app here</span>
            <span style={{ fontSize: 14, lineHeight: 1.45, color: "#6F6860", maxWidth: 200 }}>A wallet, a chat app, a bot. Anyone can read these pages.</span>
          </li>
        </ul>
      </div>

      <p style={{ margin: 0, fontSize: 15, color: "#6F6860" }}>Built on the open Spaces protocol. <a href="https://spacesprotocol.org" target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, color: "#1C1917", textDecoration: "underline" }}>Read how it works</a></p>
    </section>
  );
}
