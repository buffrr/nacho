"use client";

import React, { useEffect, useState } from "react";
import { resolveHandleLive, warmFabric } from "@/lib/fabric";
import { displayRecords, isSovereign, seqUpdatedAt, type Zone } from "@/lib/peek";
import { tokensFor } from "@/lib/theme/record";
import { toCssVars } from "@/lib/theme/web";
import { FONT_HREF } from "@/lib/theme/fonts";
import { Logo } from "../Logo";
import { initials, hueFor, type Data } from "../ProfileCard";
import { ProfileView } from "./ProfileView";

// The public profile page BODY — resolved and anchor-verified IN THE BROWSER via
// fabric's resolveLive (fabric 0.2.14), so the client is the source of truth and
// no single relay sits in the page's request path. The ~3MB WASM is dynamic-
// imported inside the fabric client, so it loads only after this shell paints.
//
// SEO/link-unfurls don't depend on this: the handle's <title>/description and the
// OG image are produced server-side from the keyname alone (see page.tsx and
// opengraph-image.tsx). A non-JS crawler therefore sees the shell + metadata,
// which is the right trade given there's no handle discovery to index anyway.
//
// `themeQuery` (the editor's ?theme= preview) themes the shell immediately; a
// normal visit paints the default theme, then re-themes when the zone resolves.

// Start loading the verifier WASM the moment this client module hydrates, so
// download + init overlaps first paint instead of blocking the first resolve.
// Guarded so it never runs during SSR (the WASM is browser-only).
if (typeof window !== "undefined") warmFabric();

type Status = "resolving" | "found" | "notfound" | "error";

const WRAP: React.CSSProperties = {
  minHeight: "100vh",
  boxSizing: "border-box",
  color: "#1C1917",
  display: "flex",
  flexDirection: "column",
};
const MAIN: React.CSSProperties = {
  width: "100%",
  maxWidth: 440,
  margin: "0 auto",
  padding: "20px 16px 48px",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: 28,
};

export function ProfilePage({
  rawHandle,
  handle,
  themeQuery,
}: {
  rawHandle: string;
  handle: string | null;
  themeQuery: string | null;
}) {
  const [zone, setZone] = useState<Zone | null>(null);
  const [status, setStatus] = useState<Status>(handle ? "resolving" : "notfound");

  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    let live: Awaited<ReturnType<typeof resolveHandleLive>> | null = null;
    setStatus("resolving");
    setZone(null);
    (async () => {
      try {
        live = await resolveHandleLive(handle);
        const fast = await live.fast;
        if (cancelled) return;
        if (fast) {
          setZone(fast);
          setStatus("found");
          // Swap in the freshness-confirmed zone if a relay has a newer one.
          live.fresh.then((fresh) => { if (!cancelled && fresh) setZone(fresh); }).catch(() => {});
        } else {
          setStatus("notfound");
        }
      } catch {
        // `fast` rejects only if no relay could answer at all → a load failure,
        // which we must NOT conflate with "not registered".
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      live?.cancel();
    };
  }, [handle]);

  // Theme from the resolved zone; the ?theme= preview themes the shell before
  // (and without) any resolve. Default tokens until a themed zone lands.
  const t = tokensFor(zone?.records ?? [], themeQuery);
  const fontHref = FONT_HREF[t.font.name];

  const data: Data | null =
    zone && handle
      ? {
          handle,
          found: true,
          sovereign: isSovereign(zone),
          updatedAt: seqUpdatedAt(zone),
          anchor: typeof zone.anchor === "number" ? zone.anchor : null,
          pubkey: zone.script_pubkey ?? null,
          numId: zone.num_id ?? null,
          alias: zone.alias ?? null,
          records: displayRecords(zone),
        }
      : null;

  return (
    <div
      className="lp-profile"
      data-details={t.details ?? undefined}
      style={{
        ...WRAP,
        background: "var(--bg)",
        color: "var(--text)",
        fontFamily: "var(--font)",
        position: "relative",
        ...(toCssVars(t) as React.CSSProperties),
      }}
    >
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {fontHref && <link rel="stylesheet" href={fontHref} />}
      {t.fx.wobble && <WobbleDefs />}
      {t.fx.scanlines && <div className="nacho-scanlines" aria-hidden />}
      {t.details === "amber" && <div className="nacho-vignette" aria-hidden />}

      <header style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 20px" }}>
        <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: "var(--text)", textDecoration: "none" }}><Logo height={36} /></a>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button id="profile-share" type="button" aria-label="Share this profile" style={{ width: 44, height: 44, border: 0, borderRadius: "50%", background: "transparent", color: "var(--text)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5" /></svg>
          </button>
          <a href="/#get" style={{ display: "inline-flex", alignItems: "center", height: 40, padding: "0 16px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.08)", color: "#1C1917", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>Get the app</a>
        </div>
      </header>

      <main style={{ ...MAIN, position: "relative" }}>
        {!handle ? (
          <NotFound handle={rawHandle} invalid />
        ) : status === "resolving" ? (
          <Skeleton handle={handle} />
        ) : status === "found" && data ? (
          <ProfileView data={data} t={t} />
        ) : status === "error" ? (
          <NotFound handle={handle} error />
        ) : (
          <NotFound handle={handle} />
        )}
      </main>

      <footer style={{ position: "relative", marginTop: "auto", padding: "8px 20px 40px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
        <a href="/#get" style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 46, padding: "0 20px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get your own keyname</a>
        <p style={{ margin: 0, fontSize: 13, color: "var(--text)", opacity: 0.7 }}>One keyname for your socials, payments and keys</p>
      </footer>
    </div>
  );
}

// The SVG displacement filters the wobble animation references (once per page).
function WobbleDefs() {
  const seeds = [3, 10, 17, 24];
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
      <defs>
        {seeds.map((seed, i) => (
          <filter key={i} id={`nacho-wq${i}`} x="-10%" y="-30%" width="120%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={seed} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={5} />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

function Skeleton({ handle }: { handle: string }) {
  const hue = hueFor(handle);
  const line = (w: number) => <span style={{ display: "inline-block", width: w, height: 12, borderRadius: 6, background: "#EFE9E1" }} />;
  return (
    <section style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <div aria-hidden="true" style={{ width: 88, height: 88, borderRadius: "50%", background: `linear-gradient(160deg, hsl(${hue} 50% 70%), hsl(${hue} 45% 58%))`, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 600 }}>{initials(handle)}</div>
      <h1 style={{ margin: "4px 0 0", fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em" }}>{handle}</h1>
      {line(120)}
    </section>
  );
}

function NotFound({ handle, invalid, error }: { handle: string; invalid?: boolean; error?: boolean }) {
  const hue = hueFor(handle);
  const message = invalid
    ? "That isn't a keyname. Keynames look like name@example — e.g. grace@key."
    : error
      ? "We couldn't reach the network to look this up. Check your connection and try again."
      : "We couldn't find this keyname. It may be unregistered.";
  return (
    <section style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 14, padding: "24px 8px" }}>
      <div aria-hidden="true" style={{ width: 80, height: 80, borderRadius: "50%", background: `linear-gradient(180deg, hsl(${hue} 12% 74%), hsl(${hue} 10% 62%))`, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 600 }}>{initials(handle)}</div>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: "-0.03em", wordBreak: "break-word" }}>{handle}</h1>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#6F6860", maxWidth: 320 }}>{message}</p>
      {!invalid && !error ? (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginTop: 4 }}>
          <a href="https://atbitcoin.com" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", height: 46, padding: "0 20px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Check if it&apos;s available</a>
          <a href="/#get" style={{ display: "inline-flex", alignItems: "center", height: 46, padding: "0 20px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.08)", color: "#1C1917", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get the app</a>
        </div>
      ) : null}
    </section>
  );
}
