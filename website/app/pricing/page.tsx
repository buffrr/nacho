import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { SiteNav } from "../SiteNav";

export const metadata: Metadata = {
  title: "Pricing · nacho",
  description:
    "A name costs $25 once — or nothing if you verify an account you already have. One payment, no renewal, yours forever.",
};

const CARD_SHADOW = "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)";
const CONTENT: CSSProperties = { width: "100%", maxWidth: 1080, margin: "0 auto", boxSizing: "border-box" };
const INK = "#1C1917";
const BODY = "#3D3833";
const MUTED = "#6F6860";

// Free-tier badge (letter mark on a tinted square).
function Badge({ children, bg }: { children: React.ReactNode; bg: string }) {
  return (
    <span style={{ flex: "0 0 36px", width: 36, height: 36, borderRadius: 9, background: bg, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14 }}>
      {children}
    </span>
  );
}

function Tier({ badge, name, req }: { badge: React.ReactNode; name: string; req: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 0" }}>
      {badge}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: INK }}>{name}</div>
        <div style={{ fontSize: 14, color: MUTED }}>{req}</div>
      </div>
    </div>
  );
}

function Check() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#197A43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 18px", marginTop: 1 }}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15, lineHeight: 1.45, color: BODY, listStyle: "none" }}>
      <Check />
      <span>{children}</span>
    </li>
  );
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div style={{ background: "#FFFFFF", borderRadius: 16, boxShadow: CARD_SHADOW, padding: "18px 18px" }}>
      <div style={{ fontSize: 16, fontWeight: 700, color: INK, letterSpacing: "-0.01em", marginBottom: 5 }}>{title}</div>
      <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: MUTED }}>{body}</p>
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <div style={{ borderTop: "1px solid #EAE2D6", padding: "18px 0" }}>
      <div style={{ fontSize: 17, fontWeight: 600, color: INK, marginBottom: 6 }}>{q}</div>
      <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.55, color: BODY, maxWidth: 640 }}>{a}</p>
    </div>
  );
}

const pill: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", height: 48, padding: "0 22px", borderRadius: 999, fontSize: 16, fontWeight: 600, textDecoration: "none" };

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
      {/* Header */}
      <SiteNav
        links={[
          { label: "Home", href: "/" },
          { label: "Pricing", href: "/pricing" },
          { label: "Sign in", href: "/app" },
        ]}
        cta={{ label: "Sign up", href: "/app?claim=free" }}
      />

      {/* Hero */}
      <section style={{ ...CONTENT, padding: "40px 24px 24px", textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 56, lineHeight: 1.05, fontWeight: 700, letterSpacing: "-0.035em" }}>Pay once.</h1>
        <p style={{ margin: "18px auto 0", fontSize: 19, lineHeight: 1.5, color: BODY, maxWidth: 620 }}>
          A name costs <strong>$25 once</strong>. If you verify an account you already have, it costs nothing. Either way it&apos;s the same name, and it&apos;s yours forever.
        </p>
      </section>

      {/* Plans */}
      <section style={{ ...CONTENT, padding: "24px 24px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20 }}>
        {/* Free */}
        <div style={{ background: "#FFFFFF", borderRadius: 28, boxShadow: "0 0 0 2px #1C1917, 0 16px 40px rgba(70, 45, 20, 0.10)", padding: 28, display: "flex", flexDirection: "column" }}>
          <div style={{ alignSelf: "flex-start", fontSize: 12.5, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: "#8F3610", background: "#FDF1E6", borderRadius: 999, padding: "5px 11px" }}>Early access</div>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", marginTop: 14 }}>Free with a verified account</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 8 }}>
            <span style={{ fontSize: 64, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1 }}>$0</span>
            <span style={{ fontSize: 15, color: MUTED }}>if you qualify</span>
          </div>
          <p style={{ margin: "14px 0 6px", fontSize: 15, lineHeight: 1.5, color: BODY }}>Prove you own one of these accounts by posting a single line from it.</p>
          <div style={{ margin: "4px 0 2px" }}>
            <Tier badge={<Badge bg="#000000">𝕏</Badge>} name="X" req="1,000+ followers, account at least a year old" />
            <Tier badge={<Badge bg="#FF6600">HN</Badge>} name="Hacker News" req="250+ karma" />
            <Tier badge={<Badge bg="#6B2FB3">SN</Badge>} name="Stacker News" req="100,000+ sats stacked" />
          </div>
          <a href="/app?claim=free" style={{ ...pill, marginTop: 18, background: "#FF7B00", color: "#FFFFFF" }}>Get your free name</a>
          <p style={{ margin: "12px 0 0", fontSize: 13, color: MUTED, textAlign: "center" }}>Pick a name, verify your account, and it&apos;s yours — right here.</p>
        </div>

        {/* Paid */}
        <div style={{ background: "#FFFFFF", borderRadius: 28, boxShadow: CARD_SHADOW, padding: 28, display: "flex", flexDirection: "column" }}>
          <div style={{ alignSelf: "flex-start", fontSize: 12.5, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: MUTED, background: "#EFE9E1", borderRadius: 999, padding: "5px 11px" }}>For everyone</div>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", marginTop: 14 }}>One payment</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 8 }}>
            <span style={{ fontSize: 64, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1 }}>$25</span>
            <span style={{ fontSize: 15, color: MUTED }}>once, not per year</span>
          </div>
          <p style={{ margin: "14px 0 10px", fontSize: 15, lineHeight: 1.5, color: BODY }}>No account to prove and nothing to post. Pick a name and pay, here or in the app.</p>
          <ul style={{ margin: "0 0 4px", padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            <Bullet>No renewal and no expiry</Bullet>
            <Bullet>Any available name, including short ones</Bullet>
            <Bullet>Link and verify your accounts whenever you like</Bullet>
            <Bullet>No Bitcoin or wallet needed to buy</Bullet>
          </ul>
          <a href="/app?add=shop" style={{ ...pill, marginTop: 18, background: INK, color: "#FFFFFF" }}>Buy a name</a>
          <p style={{ margin: "12px 0 0", fontSize: 13, color: MUTED, textAlign: "center" }}>On the web or in the nacho app</p>
        </div>
      </section>

      {/* Every handle includes */}
      <section style={{ ...CONTENT, padding: "32px 24px" }}>
        <h2 style={{ margin: "0 0 18px", fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", textAlign: "center" }}>Every name includes</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
          <Feature title="A name that's yours forever" body="Once it's issued, nobody can take it back. Not even us." />
          <Feature title="One page for everything" body="Your accounts, your site and how to pay you, at one link." />
          <Feature title="Verified accounts" body="Each account you prove shows as verified for anyone to check." />
          <Feature title="A Pay button" body="People pay you by name, straight to your own wallet." />
          <Feature title="Keys and extras" body="Publish public keys, a note, or anything else you want found." />
          <Feature title="No subscription" body="Nothing to renew and nothing that expires." />
        </div>
      </section>

      {/* FAQ */}
      <section style={{ ...CONTENT, padding: "24px 24px 48px", maxWidth: 760 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>Questions</h2>
        <Faq q="Is the free name different from the paid one?" a="No. It's the same name with the same features, and it's yours on the same terms. The only difference is how you get it." />
        <Faq q="What do I have to do for the free one?" a="Post one line from your account, or add it to your profile, saying the name is yours. We check it, then give you a code to enter in the app." />
        <Faq q="Is $25 really a one-time payment?" a="Yes. There is no renewal fee and the name doesn't expire." />
        <Faq q="Why are short names paid only?" a="Names of four characters or fewer are scarce, so they aren't part of the free offer." />
        <Faq q="How long is the free offer open?" a="It runs during early access." />
      </section>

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
