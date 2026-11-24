import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { SiteNav } from "../SiteNav";

export const metadata: Metadata = {
  title: "Pricing · nacho",
  description:
    "Your name, yours forever. Pay $25 once, or get it free by proving an account you already have.",
};

const CONTENT: CSSProperties = { width: "100%", maxWidth: 1088, margin: "0 auto", boxSizing: "border-box" };
const INK = "#1C1917";
const BODY = "#3D3833";
const MUTED = "#6F6860";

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
    <li style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 60, padding: "0 14px", borderRadius: 16, background: "#FBF6EF", listStyle: "none" }}>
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

function PayCheck({ children }: { children: React.ReactNode }) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 16, fontWeight: 500, listStyle: "none" }}>
      <span aria-hidden="true" style={{ flex: "0 0 22px", width: 22, height: 22, borderRadius: "50%", background: "#111111", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      {children}
    </li>
  );
}

const chip: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, height: 32, padding: "0 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", background: "#FFFFFF", color: "#111111", border: "2px solid #111111" };

function IncTile({ tile, bodyColor, title, body, seal }: { tile: CSSProperties; bodyColor: string; title: string; body: string; seal?: boolean }) {
  return (
    <li className="inct" style={{ boxSizing: "border-box", borderRadius: 24, padding: 22, display: "flex", flexDirection: "column", gap: 8, ...tile }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 700, letterSpacing: "-0.015em" }}>{title}{seal && <Seal size={18} />}</span>
      <span style={{ fontSize: 15, lineHeight: 1.45, color: bodyColor }}>{body}</span>
    </li>
  );
}

function Faq({ q, a, last }: { q: string; a: string; last?: boolean }) {
  return (
    <div style={{ padding: "20px 0", borderTop: "1px solid #E6DDD2", borderBottom: last ? "1px solid #E6DDD2" : undefined, display: "flex", flexDirection: "column", gap: 6 }}>
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em" }}>{q}</h3>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: BODY }}>{a}</p>
    </div>
  );
}

export default function Pricing() {
  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "linear-gradient(180deg, #FDF0E1 0px, #F6F2EC 560px)",
        fontFamily: "var(--font-inter), Inter, -apple-system, system-ui, sans-serif",
        WebkitFontSmoothing: "antialiased",
        color: INK,
      }}
    >
      <style>{`
        .prc { transition: transform .5s cubic-bezier(.3,1.5,.5,1); }
        .prc1 { transform: rotate(-1.5deg); }
        .prc2 { transform: rotate(1.5deg); }
        .prc:hover { transform: rotate(0deg) translateY(-6px); }
        .inc { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 20px; }
        .inct { transition: transform .45s cubic-bezier(.3,1.5,.5,1); }
        .inct:hover { transform: translateY(-5px) rotate(-1deg); }
        @media (max-width: 860px) { .inc { grid-template-columns: repeat(2, minmax(0,1fr)); } .prc1, .prc2 { transform: none; } }
        @media (max-width: 540px) { .inc { grid-template-columns: minmax(0,1fr); } }
        @media (prefers-reduced-motion: reduce) { .prc, .inct { transition: none !important; } }
      `}</style>

      <SiteNav
        links={[
          { label: "Home", href: "/" },
          { label: "Pricing", href: "/pricing" },
          { label: "Sign in", href: "/app" },
        ]}
        cta={{ label: "Sign up", href: "/app?add=shop" }}
      />

      <main style={{ ...CONTENT, padding: "48px 24px 96px", display: "flex", flexDirection: "column", gap: 80 }}>
        {/* Hero + plans */}
        <section style={{ display: "flex", flexDirection: "column", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 16 }}>
            <h1 style={{ margin: 0, fontSize: "clamp(40px, 6vw, 68px)", lineHeight: 1.04, fontWeight: 700, letterSpacing: "-0.04em" }}>Your name. Yours forever.</h1>
            <p style={{ margin: 0, maxWidth: 560, fontSize: 19, lineHeight: 1.5, color: BODY }}>Pay once, no rent. Or free by proving an eligible account.</p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "stretch", gap: "36px 40px", padding: "4px 8px 12px" }}>
            {/* Free */}
            <div className="prc prc1" style={{ flex: "1 1 340px", maxWidth: 480, minWidth: 0, boxSizing: "border-box", borderRadius: 32, background: "#FFFFFF", boxShadow: "0 0 0 1px rgba(70, 45, 20, 0.06), 0 24px 54px rgba(70, 45, 20, 0.14)", padding: "32px 28px 28px", display: "flex", flexDirection: "column", gap: 22 }}>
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
                <QualRow badge={<QualBadge bg="#F0ECE6" color="#1C1917">HN</QualBadge>} name="Hacker News" req="250+ karma" />
                <QualRow badge={<QualBadge bg="#F6D24A" color="#1C1917">SN</QualBadge>} name="Stacker News" req="100,000+ sats stacked" />
              </ul>
              <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                <a href="/claim" style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 56, borderRadius: 999, background: "#FFFFFF", color: INK, boxShadow: "inset 0 0 0 2px #1C1917", fontSize: 17, fontWeight: 600, textDecoration: "none" }}>Get your keyname free</a>
                <p style={{ margin: 0, textAlign: "center", fontSize: 14, color: MUTED }}>Verify here and it&apos;s yours.</p>
              </div>
            </div>

            {/* Paid — pop */}
            <div className="prc prc2" style={{ flex: "1 1 340px", maxWidth: 480, minWidth: 0, boxSizing: "border-box", borderRadius: 32, background: "#FFD25A", color: "#111111", fontFamily: "'Lexend', Inter, sans-serif", border: "3px solid #111111", boxShadow: "0 8px 0 #111111", padding: "32px 28px 28px", display: "flex", flexDirection: "column", gap: 22 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 999, background: "#111111", color: "#FFFFFF", fontSize: 13, fontWeight: 600 }}>For everyone</span>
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
                <a href="/app?add=shop" style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 56, borderRadius: 999, background: "#111111", color: "#FFFFFF", fontSize: 17, fontWeight: 600, textDecoration: "none" }}>Get your keyname</a>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
                  <span style={chip}><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18" /></svg>Card, via Stripe</span>
                  <span style={chip}><span aria-hidden="true" style={{ fontWeight: 700 }}>₿</span>Bitcoin</span>
                  <span style={chip}><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2L5 13.5h5.5L9.5 22 19 10h-6z" /></svg>Lightning</span>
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
            <IncTile tile={{ background: "#050805", color: "#39FF14", fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }} bodyColor="#B9FFB3" title="A name that's yours forever" body="Once it's issued, nobody can take it back. Not even us." />
            <IncTile tile={{ background: "#FFFFFF", color: INK, boxShadow: "0 0 0 1px rgba(70, 45, 20, 0.06), 0 12px 30px rgba(70, 45, 20, 0.08)" }} bodyColor={BODY} title="One page for everything" body="Your accounts, your site and how to pay you, at one link." />
            <IncTile tile={{ background: "#FFFFFF", color: INK, boxShadow: "0 0 0 1px rgba(70, 45, 20, 0.06), 0 12px 30px rgba(70, 45, 20, 0.08)" }} bodyColor={BODY} title="Verified accounts" seal body="Each account you prove shows as verified. Anyone can check." />
            <IncTile tile={{ background: "#FFD25A", color: "#111111", fontFamily: "'Lexend', Inter, sans-serif", border: "2.5px solid #111111", boxShadow: "0 5px 0 #111111" }} bodyColor="#3A2F12" title="A Pay button" body="People pay you by name, straight to your own wallet." />
            <IncTile tile={{ background: "linear-gradient(160deg, #2A2C5A 0%, #5B2E7A 100%)", color: "#FFFFFF", fontFamily: "'Lexend', Inter, sans-serif" }} bodyColor="rgba(255,255,255,0.82)" title="Themes" body="Pick a look for your page, or build your own." />
            <IncTile tile={{ background: "radial-gradient(120% 120% at 30% 20%, #2A1806 0%, #130A03 70%)", color: "#F2A93B", fontFamily: "'IBM Plex Mono', ui-monospace, monospace", boxShadow: "inset 0 0 0 1px #F2A93B" }} bodyColor="#FFC65C" title="Keys and extras" body="Publish public keys, a note, or anything else you want found." />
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

      {/* Footer */}
      <footer style={{ ...CONTENT, padding: "20px 24px 40px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, borderTop: "1px solid #EAE2D6" }}>
        <p style={{ margin: 0, fontSize: 13, color: MUTED }}>© 2026 Impervious Inc · nacho.io</p>
        <nav style={{ display: "flex", flexWrap: "wrap", gap: "0 4px", fontSize: 14, fontWeight: 500 }}>
          {[["/", "Home"], ["/registry", "Registry"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([href, label]) => (
            <a key={label} href={href} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 10px", textDecoration: "none", color: BODY }}>{label}</a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
