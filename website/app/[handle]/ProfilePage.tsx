"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { resolveHandleLive } from "@/lib/fabric";
import { displayRecords, isSovereign, seqUpdatedAt, type Zone } from "@/lib/peek";
import { tokensFor } from "@/lib/theme/record";
import { toCssVars } from "@/lib/theme/web";
import { FONT_HREF } from "@/lib/theme/fonts";
import { Logo } from "../Logo";
import { initials, hueFor, type Data } from "../profileData";
import { KeyVacuumLoader } from "./KeyVacuumLoader";

// The resolved profile (and its whole subtree — ThemedProfile, PaySheet, record
// icons, payment/prove helpers) is code-split out of the initial chunk, so the
// loader paints from a tiny bundle instead of waiting behind it. It's only
// needed after a resolve anyway; we warm its chunk during the resolve (below).
const ProfileView = dynamic(
  () => import("./ProfileView").then((m) => ({ default: m.ProfileView })),
  { ssr: false },
);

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

type Status = "resolving" | "found" | "notfound" | "error";

// The "lights on" reveal: the dark loader itself fades away over this long,
// relaxed window, brightening the profile up from dark (no separate veil, so the
// hex never blinks out).
const LIGHTS_MS = 1600;
const LIGHTS_EASE = "cubic-bezier(0.45, 0.05, 0.55, 0.95)"; // gentle ease-in-out, no front-loading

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
  // Reveal phases. "cover" = the dark loader is up over the whole resolve. Then a
  // black veil (same near-black as the loader) lifts off the profile — which has
  // been rendered underneath the whole time — bringing the lights up gradually,
  // instead of an abrupt cut. "lit" drops the veil.
  const [reveal, setReveal] = useState<"cover" | "lights" | "lit">(
    handle ? "cover" : "lit",
  );

  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    let live: Awaited<ReturnType<typeof resolveHandleLive>> | null = null;
    setStatus("resolving");
    setZone(null);
    // Warm the profile chunk alongside the WASM/resolve (this runs after the
    // loader has painted), so the reveal isn't gated on its download.
    void import("./ProfileView");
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

  // The loader (KeyVacuumLoader) drives the hand-off: once the resolve has
  // settled it calls `lift`. We drop the dark loader and show the profile at
  // brightness(0) — a seamless dark→dark swap — then bring the lights up.
  const lifted = useRef(false);
  const lift = React.useCallback(() => {
    if (lifted.current) return;
    lifted.current = true;
    // Reduced motion: reveal straight away (the veil's animation would be
    // disabled and otherwise sit black until its timer).
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setReveal("lit");
      return;
    }
    // Swap the dark loader for the black veil (seamless, same colour), which
    // then animates away on its own (CSS @keyframes, no timing dance); drop it
    // once the animation has finished.
    setReveal("lights");
    setTimeout(() => setReveal("lit"), LIGHTS_MS);
  }, []);
  // Safety net: never strand the viewer on the loader if onFinished never fires.
  useEffect(() => {
    if (!handle) return;
    const t = setTimeout(lift, 9000);
    return () => clearTimeout(t);
  }, [handle, lift]);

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
        // Default (untinted) profiles use the new neutral design; themed profiles
        // keep their theme background until the tint theming lands on web.
        background: t.isDefault ? "#F5F5F7" : "var(--bg)",
        color: t.isDefault ? "#1C1917" : "var(--text)",
        fontFamily: "var(--font)",
        position: "relative",
        ...(toCssVars(t) as React.CSSProperties),
      }}
    >
      {/* The loader stays up through "cover", then (in "lights") fades itself out
          over LIGHTS_MS — the same element, hex and all, so there's no handoff
          blink; the profile brightens up from dark as it goes. */}
      {reveal !== "lit" && handle && (
        <Interstitial
          handle={handle}
          done={status !== "resolving"}
          onFinished={lift}
          fading={reveal === "lights"}
        />
      )}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {fontHref && <link rel="stylesheet" href={fontHref} />}
      {t.fx.wobble && <WobbleDefs />}
      {t.fx.scanlines && <div className="nacho-scanlines" aria-hidden />}
      {t.details === "amber" && <div className="nacho-vignette" aria-hidden />}

      <header style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 20px" }}>
        <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: "var(--text)", textDecoration: "none" }}><Logo height={36} /></a>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button id="profile-share" type="button" aria-label="Share this profile" style={{ height: 40, padding: "0 16px 0 12px", border: 0, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5" /></svg>
            <span>Share</span>
          </button>
          <a href="/#get" style={{ display: "inline-flex", alignItems: "center", height: 40, padding: "0 16px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(0, 0, 0, 0.08)", color: "#1C1917", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>Get the app</a>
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
        <a href="/app?add=shop" style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 46, padding: "0 20px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get your own keyname</a>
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

// The full-viewport loading interstitial: a dark screen where the keyname mark
// draws itself by eating a public key. It stays dark throughout; the reveal is a
// "lights on" brighten of the profile beneath (see ProfilePage), so the loader
// ends dark and hands off to a pitch-black profile with no jump.
function Interstitial({
  handle,
  done,
  onFinished,
  fading,
}: {
  handle: string;
  done: boolean;
  onFinished: () => void;
  fading: boolean;
}) {
  return (
    <div
      role="status"
      aria-label={`Resolving ${handle}`}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        // Light palette — the website is always light, so the loader is too.
        background: "#f6f2ec",
        display: "flex",
        flexDirection: "column",
        // The whole loader fades away to reveal the profile beneath.
        ...(fading
          ? {
              pointerEvents: "none",
              animation: `nachoLightsOn ${LIGHTS_MS}ms ${LIGHTS_EASE} forwards`,
            }
          : {}),
      }}
    >
      <div style={{ flex: 1, minHeight: 0, width: "100%", maxWidth: 500, margin: "0 auto", position: "relative" }}>
        <KeyVacuumLoader done={done} onFinished={onFinished} ink="#1c1917" bg="#f6f2ec" />
      </div>
      <div
        style={{
          padding: "16px 0 34px",
          textAlign: "center",
          fontFamily: "var(--font-inter), Inter, -apple-system, system-ui, sans-serif",
          fontSize: 15,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          color: "#6b635a",
        }}
      >
        {handle}
      </div>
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
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#6E6E73", maxWidth: 320 }}>{message}</p>
      {!invalid && !error ? (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginTop: 4 }}>
          {/* Register right here through nacho — the shop opens with this name
              already searched, so they see availability + add it to their cart. */}
          <a href={`/app?add=shop&name=${encodeURIComponent(handle.split("@")[0])}`} style={{ display: "inline-flex", alignItems: "center", height: 46, padding: "0 20px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get this keyname</a>
          <a href="/#get" style={{ display: "inline-flex", alignItems: "center", height: 46, padding: "0 20px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(0, 0, 0, 0.08)", color: "#1C1917", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get the app</a>
        </div>
      ) : null}
    </section>
  );
}
