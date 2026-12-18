"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Logo } from "../Logo";
import { loadSession } from "../app/sessionStore";

// The floating pill navbar, matching the home page's .site-head. Session-aware:
// a signed-in visitor sees "Open app" → the dashboard instead of Sign in / Sign
// up. SSR renders the signed-out state (we only know the session client-side);
// it flips on hydration.
const INK = "#1C1917";
const link: CSSProperties = {
  display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 12px",
  textDecoration: "none", color: "#3D3833", fontSize: 15, fontWeight: 500,
};
const cta: CSSProperties = {
  display: "inline-flex", alignItems: "center", height: 44, marginLeft: 6, padding: "0 20px",
  borderRadius: 999, background: INK, color: "#FFFFFF", fontWeight: 600, fontSize: 15, textDecoration: "none",
};

export default function PricingNav() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    try { setSignedIn(!!loadSession()); } catch { /* no-op */ }
  }, []);

  return (
    <header
      style={{
        position: "sticky", top: 14, zIndex: 10,
        width: "calc(100% - 48px)", maxWidth: 1176, margin: "14px auto 0", boxSizing: "border-box",
        padding: "8px 8px 8px 24px",
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px 24px",
        background: "#FFFFFF", borderRadius: 999,
        boxShadow: "0 0 0 1px rgba(28,25,23,.08), 0 12px 32px -12px rgba(28,25,23,.3)",
      }}
    >
      <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: INK, textDecoration: "none" }}>
        <Logo height={36} />
      </a>
      <nav style={{ display: "flex", alignItems: "center", gap: "4px 6px" }}>
        <a href="/" style={link}>Home</a>
        <a href="/pricing" style={link}>Pricing</a>
        {signedIn ? (
          <a href="/app" style={cta}>Open app</a>
        ) : (
          <>
            <a href="/app" style={link}>Sign in</a>
            <a href="/app?add=shop" style={cta}>Sign up</a>
          </>
        )}
      </nav>
    </header>
  );
}
