import type { CSSProperties } from "react";
import { Logo } from "./Logo";

// One shared top nav for the marketing pages (landing / pricing / claim) so the
// logo size, container width (1080), padding and link styling can't drift apart.
// Links + the optional dark CTA are passed per page; the chrome is identical.
// Plain component (no hooks) so server and client pages can both use it.

const WRAP: CSSProperties = {
  width: "100%",
  maxWidth: 1080,
  margin: "0 auto",
  boxSizing: "border-box",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px 24px",
  padding: "16px 24px",
};
const LINK: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "0 12px",
  textDecoration: "none",
  color: "#3D3833",
};
const CTA: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  height: 44,
  marginLeft: 6,
  padding: "0 18px",
  borderRadius: 999,
  background: "#1C1917",
  color: "#FFFFFF",
  fontWeight: 600,
  textDecoration: "none",
};

export type NavLink = { label: string; href: string };

export function SiteNav({
  links = [],
  cta,
  maxWidth = 1080,
  logoHeight = 32,
}: {
  links?: NavLink[];
  cta?: NavLink;
  maxWidth?: number;
  logoHeight?: number;
}) {
  return (
    <header style={{ ...WRAP, maxWidth }}>
      <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: "#1C1917", textDecoration: "none" }}>
        <Logo height={logoHeight} />
      </a>
      <nav className="site-nav" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 6px", fontSize: 15, fontWeight: 500 }}>
        {links.map((l) => (
          <a key={`${l.href}:${l.label}`} href={l.href} style={LINK}>{l.label}</a>
        ))}
        {cta && <a href={cta.href} style={CTA}>{cta.label}</a>}
      </nav>
    </header>
  );
}
