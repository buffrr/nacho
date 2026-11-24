import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { SiteNav } from "../SiteNav";

export const metadata: Metadata = {
  title: "Free keyname · nacho",
  description:
    "Register a nacho keyname for free during early access if you have a verified X, Hacker News or Stacker News account.",
  robots: { index: false, follow: false },
};

const CARD_SHADOW = "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)";
const CONTENT: CSSProperties = { width: "100%", maxWidth: 720, margin: "0 auto", boxSizing: "border-box" };
const INK = "#1C1917";
const BODY = "#3D3833";
const MUTED = "#6F6860";
const pill: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", height: 48, padding: "0 22px", borderRadius: 999, fontSize: 16, fontWeight: 600, textDecoration: "none" };

function Badge({ children, bg }: { children: React.ReactNode; bg: string }) {
  return (
    <span style={{ flex: "0 0 38px", width: 38, height: 38, borderRadius: 10, background: bg, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14 }}>{children}</span>
  );
}

function Tier({ badge, name, req }: { badge: React.ReactNode; name: string; req: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 13, padding: "14px 16px", background: "#FFFFFF", borderRadius: 14, boxShadow: CARD_SHADOW }}>
      {badge}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 15.5, fontWeight: 600, color: INK }}>{name}</div>
        <div style={{ fontSize: 14, color: MUTED }}>{req}</div>
      </div>
    </div>
  );
}

function Rule({ h, p }: { h: string; p: string }) {
  return (
    <div style={{ padding: "14px 0", borderTop: "1px solid #EAE2D6" }}>
      <div style={{ fontSize: 15.5, fontWeight: 600, color: INK }}>{h}</div>
      <p style={{ margin: "3px 0 0", fontSize: 14.5, lineHeight: 1.5, color: BODY }}>{p}</p>
    </div>
  );
}

export default function Claim() {
  return (
    <div style={{ minHeight: "100dvh", background: "linear-gradient(180deg, #FDF0E1 0px, #F6F2EC 560px)", fontFamily: "var(--font-inter), Inter, -apple-system, system-ui, sans-serif", WebkitFontSmoothing: "antialiased", color: INK }}>
      <SiteNav links={[{ label: "Pricing", href: "/pricing" }]} />

      <section style={{ ...CONTENT, padding: "40px 24px 10px", textAlign: "center" }}>
        <div style={{ display: "inline-block", fontSize: 12.5, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: "#8F3610", background: "#FDF1E6", borderRadius: 999, padding: "5px 12px" }}>Early access</div>
        <h1 style={{ margin: "16px 0 0", fontSize: 44, lineHeight: 1.08, fontWeight: 700, letterSpacing: "-0.03em" }}>Free keyname with a verified account</h1>
        <p style={{ margin: "16px auto 0", fontSize: 18, lineHeight: 1.5, color: BODY, maxWidth: 560 }}>
          You can register a name for free if you have an account on X, Hacker News or Stacker News. Pick a name, verify your account, and get it — right here on the web.
        </p>
      </section>

      <section style={{ ...CONTENT, padding: "24px 24px" }}>
        <p style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: MUTED }}>Qualify with one of</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Tier badge={<Badge bg="#000000">𝕏</Badge>} name="X" req="1,000+ followers · account at least a year old" />
          <Tier badge={<Badge bg="#FF6600">HN</Badge>} name="Hacker News" req="250+ karma" />
          <Tier badge={<Badge bg="#6B2FB3">SN</Badge>} name="Stacker News" req="100,000+ sats stacked" />
        </div>

        <div style={{ marginTop: 22, background: "#FFFFFF", borderRadius: 20, boxShadow: CARD_SHADOW, padding: 24, textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.01em" }}>Get your free keyname</div>
          <p style={{ margin: "8px auto 16px", fontSize: 15, lineHeight: 1.5, color: BODY, maxWidth: 440 }}>
            Pick a name, prove a qualifying account, and it&apos;s yours — right here or in the nacho app. Or buy any name for $25.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            <a href="/app?claim=free" style={{ ...pill, background: INK, color: "#FFFFFF" }}>Get started</a>
            <a href="/pricing" style={{ ...pill, background: "transparent", color: INK, boxShadow: "inset 0 0 0 1px #DDD3C5" }}>See pricing</a>
          </div>
        </div>
      </section>

      <section style={{ ...CONTENT, padding: "16px 24px 48px" }}>
        <h2 style={{ margin: "0 0 2px", fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" }}>The rules</h2>
        <Rule h="One free keyname per account." p="Each X, Hacker News or Stacker News account can get one once." />
        <Rule h="Short keynames are paid only." p="Names of four characters or fewer cost $25 on every route." />
        <Rule h="No reservation needed." p="Names aren't held while you verify — you only get one once your account is proven, so nobody can block a name without a qualifying account." />
        <Rule h="The name is yours either way." p="Remove the proof later and you keep the name, but it&apos;s no longer verified." />
        <Rule h="Get it on the web or in the app." p="Verify and get it here, or enter a redeem code in the nacho app — either attaches the keyname to your keystore." />
      </section>

      <footer style={{ ...CONTENT, maxWidth: 1000, padding: "20px 24px 40px", borderTop: "1px solid #EAE2D6" }}>
        <p style={{ margin: 0, fontSize: 13, color: MUTED }}>© 2026 Impervious Inc · nacho.io</p>
      </footer>
    </div>
  );
}
