"use client";

// Last-resort boundary for an error thrown in the root layout itself — it
// REPLACES the layout, so it must render its own <html>/<body>. Kept dependency-
// free (no fonts/CSS) so it can't fail the same way.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  if (process.env.NODE_ENV !== "production" && typeof console !== "undefined") console.error("[nacho] fatal error:", error);
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          padding: 24,
          background: "#F5F5F7",
          color: "#1C1917",
          fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>Something went wrong</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#6E6E73", maxWidth: 360 }}>Please reload the page.</p>
        <button
          type="button"
          onClick={() => reset()}
          style={{ marginTop: 8, height: 46, padding: "0 22px", border: 0, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}
