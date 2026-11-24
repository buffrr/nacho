import type { CSSProperties } from "react";

// "Three steps, then it's yours." — each step shows a little preview of the UI.

function Seal({ size = 16, fill = "#E66C1A" }: { size?: number; fill?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ flex: `0 0 ${size}px` }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
const CARD: CSSProperties = { boxSizing: "border-box", height: 132, borderRadius: 22, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 12px 32px rgba(70, 45, 20, 0.08)", padding: 16, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 };
const H3: CSSProperties = { margin: "6px 0 0", fontSize: 22, fontWeight: 700, letterSpacing: "-0.025em" };
const P: CSSProperties = { margin: 0, fontSize: 16, lineHeight: 1.45, color: "#3D3833" };

const KeyIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4" /><path d="M10.85 12.15 19 4M18 5l2 2M15 8l2 2" /></svg>
);
const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);
const Arrow = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1C1917" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13.5 6.5 19 12l-5.5 5.5" /></svg>
);
const glyph = (bg: string, children: React.ReactNode) => (
  <span aria-hidden style={{ flex: "0 0 26px", width: 26, height: 26, borderRadius: 8, background: bg, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700 }}>{children}</span>
);
const proofRow = (icon: React.ReactNode, label: string, value: string) => (
  <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
    {icon}
    <span style={{ fontWeight: 600 }}>{label}</span>
    <span style={{ marginLeft: "auto", color: "#6F6860" }}>{value}</span>
    <Seal size={16} />
  </span>
);

export function StepsSection({ contentStyle }: { contentStyle: CSSProperties }) {
  return (
    <section id="how" style={{ ...contentStyle, padding: "0 24px", display: "flex", flexDirection: "column", gap: 40 }}>
      <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Three steps, then it&apos;s yours.</h2>
      <ol className="hsteps">
        <li className="hstep">
          <span aria-hidden className="hnum">1</span>
          <div style={{ ...CARD, alignItems: "center" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 10, height: 46, padding: "0 18px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600 }}><KeyIcon />Create a passkey</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "#197A43" }}><Check />No email, no password</span>
          </div>
          <h3 style={H3}>Sign up</h3>
          <p style={P}>One tap with a passkey.</p>
        </li>

        <li aria-hidden className="harrow"><Arrow /></li>

        <li className="hstep">
          <span aria-hidden className="hnum">2</span>
          <div style={CARD}>
            <span style={{ display: "flex", alignItems: "center", height: 44, padding: "0 6px 0 16px", borderRadius: 999, background: "#F6F2EC", fontSize: 15, fontWeight: 600 }}>you@bitcoin<span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", height: 32, padding: "0 12px", borderRadius: 999, background: "#E3F3E8", color: "#197A43", fontSize: 13 }}>Available</span></span>
            <span style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 40, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 14, fontWeight: 600 }}>Pay $25 once</span>
          </div>
          <h3 style={H3}>Pick your keyname</h3>
          <p style={P}>$25 once. No renewals, ever.</p>
        </li>

        <li aria-hidden className="harrow"><Arrow /></li>

        <li className="hstep">
          <span aria-hidden className="hnum">3</span>
          <div style={CARD}>
            {proofRow(glyph("#111111", "𝕏"), "X", "@you")}
            <span style={{ height: 1, background: "#F1ECE5" }} />
            {proofRow(glyph("#181717", <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2 0 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17 4.7 18 5 18 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.1 0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z" /></svg>), "GitHub", "you")}
          </div>
          <h3 style={H3}>Prove your accounts</h3>
          <p style={P}>Each one you prove shows as verified.</p>
        </li>
      </ol>
    </section>
  );
}
