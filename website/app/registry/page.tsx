import type { Metadata } from "next";
import { Logo } from "../Logo";

export const metadata: Metadata = {
  title: "Registry",
  description:
    "The nacho registry operates top-level spaces on the Spaces protocol, including @bitcoin and @orbee.",
  alternates: { canonical: "/registry" },
};

// Ported from the design canvas (Registry.dc.html) — neutral design language.
export default function RegistryPage() {
  return (
    <div
      style={{
        minHeight: "100vh",
        boxSizing: "border-box",
        background: "#F5F5F7",
        color: "#1C1917",
        fontFamily: "Inter, -apple-system, system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <header style={{ width: "100%", maxWidth: 1088, margin: "0 auto", boxSizing: "border-box", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px 24px", padding: "16px 24px" }}>
        <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: "#1C1917", textDecoration: "none" }}><Logo height={36} /></a>
        <nav style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 6px", fontSize: 15, fontWeight: 500 }}>
          <a href="/" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 12px", textDecoration: "none", color: "#3A3A3C" }}>Home</a>
          <a href="https://spacesprotocol.org" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 12px", textDecoration: "none", color: "#3A3A3C" }}>Spaces protocol</a>
          <a href="/app" style={{ display: "inline-flex", alignItems: "center", height: 44, marginLeft: 6, padding: "0 18px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontWeight: 600, textDecoration: "none" }}>Get the app</a>
        </nav>
      </header>

      <main style={{ width: "100%", maxWidth: 720, margin: "0 auto", boxSizing: "border-box", padding: "56px 24px 96px", display: "flex", flexDirection: "column", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h1 style={{ margin: 0, fontSize: "clamp(36px, 5vw, 52px)", lineHeight: 1.06, fontWeight: 700, letterSpacing: "-0.04em" }}>The nacho registry</h1>
          <p style={{ margin: 0, fontSize: 19, lineHeight: 1.5, color: "#3A3A3C" }}>Operating top-level spaces on the Spaces protocol.</p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16, fontSize: 17, lineHeight: 1.6, color: "#3A3A3C" }}>
          <p style={{ margin: 0 }}>Impervious Inc runs the registry for several top-level spaces. A top-level space such as <strong style={{ color: "#1C1917" }}>@bitcoin</strong> is bought through a permissionless Bitcoin auction, and its owner issues keynames under it.</p>
          <p style={{ margin: 0 }}>Keynames are issued in batches. Each batch is committed to Bitcoin as a single Merkle root, and every keyname carries an inclusion proof to that root. Records are stored on relays and verified against the root, and you keep control of your own keys.</p>
        </div>

        <section style={{ boxSizing: "border-box", background: "#FFFFFF", borderRadius: 28, boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05), 0 10px 28px rgba(0, 0, 0, 0.06)", padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#6E6E73" }}>Spaces we operate</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em" }}>
            <span style={{ display: "inline-flex", alignItems: "center", height: 44, padding: "0 18px", borderRadius: 999, background: "#F5F5F7" }}>@bitcoin</span>
            <span style={{ display: "inline-flex", alignItems: "center", height: 44, padding: "0 18px", borderRadius: 999, background: "#F5F5F7" }}>@orbee</span>
          </div>
          <p style={{ margin: 0, fontSize: 14, color: "#6E6E73" }}>More are planned.</p>
        </section>

        <section style={{ boxSizing: "border-box", borderRadius: 28, background: "#1C1917", color: "#FFFFFF", padding: "32px 24px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 26, lineHeight: 1.15, fontWeight: 700, letterSpacing: "-0.03em" }}>Operate a space with us</h2>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#D1D1D6" }}>Own a top-level space? We can run it for you. Email us with the details of your space.</p>
          <a href="mailto:support@impervious.com" style={{ marginTop: 8, display: "inline-flex", alignItems: "center", height: 48, padding: "0 22px", borderRadius: 999, background: "#FFFFFF", color: "#1C1917", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>support@impervious.com</a>
        </section>
      </main>

      <footer style={{ marginTop: "auto", padding: "0 24px 40px", textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 13, color: "#6E6E73" }}>© 2026 Impervious Inc · nacho.io</p>
      </footer>
    </div>
  );
}
