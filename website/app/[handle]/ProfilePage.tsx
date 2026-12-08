"use client";

import React, { useEffect, useRef, useState } from "react";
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
  // The full-viewport loading interstitial. It stays up over the whole resolve
  // so the default→theme recolour happens BEHIND it — the viewer only ever sees
  // the loader, then the finished themed page, never a half-painted flip.
  const [cover, setCover] = useState<"shown" | "fading" | "gone">(handle ? "shown" : "gone");
  const coverStart = useRef<number>(Date.now());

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

  // Lift the interstitial once the resolve settles. For a themed hit we give the
  // webfont a brief window to load first (so text doesn't swap under the viewer
  // as the cover lifts), capped so a slow/blocked font never strands the loader;
  // and we hold the cover a short minimum so an instant/cached resolve doesn't
  // flash it. not-found/error lift right away (default theme, no font to wait on).
  useEffect(() => {
    if (status === "resolving") {
      coverStart.current = Date.now();
      setCover("shown");
      return;
    }
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const lift = () => {
      if (cancelled) return;
      const hold = Math.max(0, 420 - (Date.now() - coverStart.current));
      timers.push(setTimeout(() => {
        if (cancelled) return;
        setCover("fading");
        timers.push(setTimeout(() => { if (!cancelled) setCover("gone"); }, 460));
      }, hold));
    };
    if (status === "found" && fontHref && typeof document !== "undefined" && document.fonts) {
      const cap = setTimeout(lift, 650);
      timers.push(cap);
      document.fonts.ready.then(() => { clearTimeout(cap); lift(); }).catch(() => {});
    } else {
      lift();
    }
    return () => { cancelled = true; timers.forEach(clearTimeout); };
  }, [status, fontHref]);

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
      {cover !== "gone" && handle && <Interstitial handle={handle} fading={cover === "fading"} />}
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
          // The interstitial covers this; nothing to paint underneath yet.
          null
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

// The full-viewport loading interstitial. Brand-neutral (warm cream + the nacho
// mark) on purpose: it is plainly a loading screen, NOT a dim preview of the
// profile, so when it lifts to reveal the finished themed page the change reads
// as "loading done", never as the page recolouring itself. The resolved theme
// is applied to the page underneath while this is up, so there is no flip to see.
function Interstitial({ handle, fading }: { handle: string; fading: boolean }) {
  return (
    <div
      aria-hidden={fading}
      role="status"
      aria-label={`Resolving ${handle}`}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "linear-gradient(180deg, #FDF0E1 0%, #F6F2EC 62%)",
        color: "#1C1917",
        fontFamily: "var(--font-inter), Inter, -apple-system, system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
        opacity: fading ? 0 : 1,
        transform: fading ? "scale(1.015)" : "none",
        transition: "opacity 0.46s ease, transform 0.46s ease",
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      {/* The keyname glyph drawing itself — the loop IS the loading indicator
          (the stroke-draw CSS lives in profile.css under .ld-draw). */}
      <svg
        className="ld-draw"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="-2 -3 48 48"
        width={88}
        height={88}
        fill="none"
        stroke="currentColor"
        strokeWidth={3.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label={`Resolving ${handle}`}
      >
        <path className="r" pathLength={1} d="M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z" />
        <path className="s" pathLength={1} d="M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067" />
      </svg>
      <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em", color: "#6F6860" }}>{handle}</div>
    </div>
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
