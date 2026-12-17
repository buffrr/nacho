import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Logo } from "../Logo";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "A keyname for life. Pay $25 once, or get it free by proving an account you already have.",
  alternates: { canonical: "/pricing" },
};

const CONTENT: CSSProperties = { width: "100%", maxWidth: 1088, margin: "0 auto", boxSizing: "border-box" };
const INK = "#1C1917";
const BODY = "#3A3A3C";
const MUTED = "#6E6E73";

// 8-point verified badge (two rounded squares, one rotated 45°, white check).
function Seal({ size = 18, fill = "#E66C1A" }: { size?: number; fill?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ flex: "0 0 auto" }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QualRow({ badge, name, req }: { badge: React.ReactNode; name: string; req: string }) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 60, padding: "0 14px", borderRadius: 20, background: "#F5F5F7", listStyle: "none" }}>
      {badge}
      <span style={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>{name}</span>
        <span style={{ fontSize: 14, color: MUTED }}>{req}</span>
      </span>
    </li>
  );
}

function QualBadge({ bg, color = "#FFFFFF", children }: { bg: string; color?: string; children: React.ReactNode }) {
  return (
    <span aria-hidden="true" style={{ flex: "0 0 32px", width: 32, height: 32, borderRadius: 9, background: bg, color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700 }}>
      {children}
    </span>
  );
}

// Checklist tick on the (black) paid card: white dot, black check.
function PayCheck({ children }: { children: React.ReactNode }) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 16, fontWeight: 500, listStyle: "none" }}>
      <span aria-hidden="true" style={{ flex: "0 0 22px", width: 22, height: 22, borderRadius: "50%", background: "#FFFFFF", color: "#000000", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      {children}
    </li>
  );
}

const payChip: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, height: 32, padding: "0 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", background: "#000000", color: "#FFFFFF", border: "1px solid rgba(255, 255, 255, 0.4)" };

function IncTile({ title, body, seal }: { title: string; body: string; seal?: boolean }) {
  return (
    <li className="inct" style={{ boxSizing: "border-box", borderRadius: 20, padding: 22, display: "flex", flexDirection: "column", gap: 8, background: "#FFFFFF", color: INK }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 700, letterSpacing: "-0.015em" }}>{title}{seal && <Seal size={18} />}</span>
      <span style={{ fontSize: 15, lineHeight: 1.45, color: MUTED }}>{body}</span>
    </li>
  );
}

function Faq({ q, a, last }: { q: string; a: string; last?: boolean }) {
  return (
    <div style={{ padding: "20px 0", borderTop: "1px solid #D1D1D6", borderBottom: last ? "1px solid #D1D1D6" : undefined, display: "flex", flexDirection: "column", gap: 6 }}>
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em" }}>{q}</h3>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: BODY }}>{a}</p>
    </div>
  );
}

const navLink: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 12px", textDecoration: "none", color: "#3A3A3C" };

export default function Pricing() {
  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "#F5F5F7",
        fontFamily: "var(--font-inter), Inter, -apple-system, system-ui, sans-serif",
        WebkitFontSmoothing: "antialiased",
        color: INK,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <style>{`
        .prc { transition: transform .5s cubic-bezier(.3,1.5,.5,1); }
        .prc1 { transform: rotate(-1.5deg); }
        .prc2 { transform: rotate(1.5deg); }
        .prc:hover { transform: rotate(0deg) translateY(-6px); }
        .inc { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 20px; }
        .inct { transition: transform .45s cubic-bezier(.3,1.5,.5,1); box-shadow: 0 1px 2px rgba(0,0,0,.05), 0 10px 28px rgba(0,0,0,.06); }
        .inct:hover { transform: translateY(-5px) rotate(-1deg); }
        @media (max-width: 860px) { .inc { grid-template-columns: repeat(2, minmax(0,1fr)); } .prc1, .prc2 { transform: none; } }
        @media (max-width: 540px) { .inc { grid-template-columns: minmax(0,1fr); } }
        @media (prefers-reduced-motion: reduce) { .prc, .inct { transition: none !important; } }
      `}</style>

      <header style={{ ...CONTENT, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px 24px", padding: "16px 24px" }}>
        <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: INK, textDecoration: "none" }}><Logo height={36} /></a>
        <nav style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 6px", fontSize: 15, fontWeight: 500 }}>
          <a href="/" style={navLink}>Home</a>
          <a href="/pricing" style={navLink}>Pricing</a>
          <a href="/app" style={navLink}>Sign in</a>
          <a href="/app?add=shop" style={{ display: "inline-flex", alignItems: "center", height: 44, marginLeft: 6, padding: "0 20px", borderRadius: 999, background: INK, color: "#FFFFFF", fontWeight: 600, textDecoration: "none" }}>Sign up</a>
        </nav>
      </header>

      <main style={{ ...CONTENT, padding: "48px 24px 96px", display: "flex", flexDirection: "column", gap: 80 }}>
        {/* Hero + plans */}
        <section style={{ display: "flex", flexDirection: "column", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 16 }}>
            <h1 style={{ margin: 0, fontSize: "clamp(40px, 6vw, 68px)", lineHeight: 1.04, fontWeight: 700, letterSpacing: "-0.04em" }}>A keyname for life.</h1>
            <p style={{ margin: 0, maxWidth: 560, fontSize: 19, lineHeight: 1.5, color: BODY }}>Pay once, no rent. Or free by proving an eligible account.</p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "stretch", gap: "36px 40px", padding: "4px 8px 12px" }}>
            {/* Free */}
            <div className="prc prc1" style={{ flex: "1 1 340px", maxWidth: 480, minWidth: 0, boxSizing: "border-box", borderRadius: 28, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05), 0 10px 28px rgba(0, 0, 0, 0.06)", padding: "32px 28px 28px", display: "flex", flexDirection: "column", gap: 22 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, height: 30, padding: "0 12px", borderRadius: 999, background: "#E3F3E8", color: "#197A43", fontSize: 13, fontWeight: 600 }}><Seal size={15} fill="#23995A" />Early access</span>
                <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: "-0.025em" }}>Free with a verified account</h2>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                  <span style={{ fontSize: 72, lineHeight: 0.95, fontWeight: 700, letterSpacing: "-0.05em" }}>$0</span>
                  <span style={{ fontSize: 16, color: MUTED }}>if you qualify</span>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: BODY }}>Prove you own one of these accounts by posting a single line from it.</p>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                <QualRow badge={<QualBadge bg="#111111"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 4l14 16M19 4L5 20" /></svg></QualBadge>} name="X" req="1,000+ followers, account at least a year old" />
                <QualRow badge={<QualBadge bg="#EDEDF0" color="#1C1917">HN</QualBadge>} name="Hacker News" req="250+ karma" />
                <QualRow badge={<QualBadge bg="#EDEDF0" color="#1C1917">SN</QualBadge>} name="Stacker News" req="100,000+ sats stacked" />
              </ul>
              <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                <a href="/app?claim=free" style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 56, borderRadius: 999, background: "#FFFFFF", color: INK, boxShadow: "inset 0 0 0 2px #1C1917", fontSize: 17, fontWeight: 600, textDecoration: "none" }}>Get your keyname free</a>
                <p style={{ margin: 0, textAlign: "center", fontSize: 14, color: MUTED }}>Verify here and it&apos;s yours.</p>
              </div>
            </div>

            {/* Paid — the clean black card */}
            <div className="prc prc2" style={{ flex: "1 1 340px", maxWidth: 480, minWidth: 0, boxSizing: "border-box", borderRadius: 28, background: "#000000", color: "#FFFFFF", padding: "32px 28px 28px", display: "flex", flexDirection: "column", gap: 22 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 999, background: "#FFFFFF", color: "#000000", fontSize: 13, fontWeight: 600 }}>For everyone</span>
                <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" }}>One payment</h2>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                  <span style={{ fontSize: 72, lineHeight: 0.95, fontWeight: 700, letterSpacing: "-0.04em" }}>$25</span>
                  <span style={{ fontSize: 16 }}>once</span>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Pick a name. Pay once.</p>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14 }}>
                <PayCheck>No renewal and no expiry</PayCheck>
                <PayCheck>Any available name, including short ones</PayCheck>
                <PayCheck>Verify your accounts whenever you like</PayCheck>
                <PayCheck>No Bitcoin or wallet needed to buy</PayCheck>
              </ul>
              <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                <a href="/app?add=shop" style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 56, borderRadius: 999, background: "#FFFFFF", color: "#000000", fontSize: 17, fontWeight: 600, textDecoration: "none" }}>Get your keyname</a>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
                  <span style={payChip}><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18" /></svg>Card, via Stripe</span>
                  <span style={payChip}><span aria-hidden="true" style={{ fontWeight: 700 }}>₿</span>Bitcoin</span>
                  <span style={payChip}><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2L5 13.5h5.5L9.5 22 19 10h-6z" /></svg>Lightning</span>
                </div>
                <p style={{ margin: 0, textAlign: "center", fontSize: 14 }}>On the web or in the nacho app</p>
              </div>
            </div>
          </div>
        </section>

        {/* Every keyname includes */}
        <section style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <h2 style={{ margin: 0, fontSize: "clamp(28px, 4vw, 38px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Every keyname includes</h2>
          <ul className="inc">
            <IncTile title="A name that's yours forever" body="Once it's issued, nobody can take it back. Not even us." />
            <IncTile title="One page for everything" body="Your accounts, your site and how to pay you, at one link." />
            <IncTile title="Verified accounts" seal body="Each account you prove shows as verified. Anyone can check." />
            <IncTile title="A Pay button" body="People pay you by name, straight to your own wallet." />
            <IncTile title="Themes" body="Pick a look for your page, or build your own." />
            <IncTile title="Keys and extras" body="Publish public keys, a note, or anything else you want found." />
          </ul>
        </section>

        {/* FAQ */}
        <section style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 760 }}>
          <h2 style={{ margin: 0, fontSize: "clamp(28px, 3.6vw, 38px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Questions</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <Faq q="What's a keyname?" a="It's what we call your name. A keyname is a name like alice@bitcoin that you hold with your own keys, so no platform can take it back." />
            <Faq q="Is the free name different from the paid one?" a="No. It's the same name with the same features, and it's yours on the same terms. The only difference is how you get it." />
            <Faq q="What do I have to do for the free one?" a="Post one line from your account, or add it to your profile, saying the name is yours. We check it, and the name is yours. It all happens on the web." />
            <Faq q="Is $25 really a one-time payment?" a="Yes. There is no renewal fee and the name doesn't expire." />
            <Faq q="Why are short names paid only?" a="Names of four characters or fewer are scarce, so they aren't part of the free offer." />
            <Faq q="How long is the free offer open?" a="It runs during early access." last />
          </div>
        </section>
      </main>

      <footer style={{ marginTop: "auto", padding: "0 24px 40px", textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 13, color: MUTED }}>© 2026 Impervious Inc · nacho.io</p>
      </footer>
    </div>
  );
}
