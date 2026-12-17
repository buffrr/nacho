"use client";

import { useEffect } from "react";

// Route-level error boundary: a thrown render/runtime error in any page shows this
// instead of a blank screen, with a retry (Next re-renders the segment) and a way
// home.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") console.error("[nacho] render error:", error);
  }, [error]);

  return (
    <main
      style={{
        minHeight: "100vh",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        padding: 24,
        background: "#F5F5F7",
        color: "#1C1917",
        fontFamily: "var(--font-inter), Inter, -apple-system, system-ui, sans-serif",
        textAlign: "center",
      }}
    >
      <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>Something went wrong</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#6E6E73", maxWidth: 360 }}>
        An unexpected error came up. Try again, or head back home.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginTop: 8 }}>
        <button
          type="button"
          onClick={() => reset()}
          style={{ height: 46, padding: "0 22px", border: 0, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
        >
          Try again
        </button>
        <a
          href="/"
          style={{ height: 46, padding: "0 22px", display: "inline-flex", alignItems: "center", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(0,0,0,0.08)", color: "#1C1917", fontSize: 15, fontWeight: 600, textDecoration: "none" }}
        >
          Home
        </a>
      </div>
    </main>
  );
}
