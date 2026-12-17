"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { resolveHandleLive } from "@/lib/fabric";
import { displayRecords, isSovereign, seqUpdatedAt, type Zone } from "@/lib/peek";
import { resolveTint, parseThemeValue } from "@/lib/theme/tint";
import { Logo } from "../Logo";
import { initials, hueFor, type Data } from "../profileData";
import { AvatarResolveLoader } from "./AvatarResolveLoader";

// The resolved profile (and its whole subtree — PaySheet, record icons,
// payment/prove helpers) is code-split out of the initial chunk, so the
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
  // The resolve loader is the keyname's own avatar; it turns while resolving, then
  // drops into the profile's header-seal spot as the profile comes up around it.
  //   dropping — the drop/fade has begun → reveal the content underneath.
  //   landed   — the avatar has landed → unmount the loader, show the real seal.
  const [dropping, setDropping] = useState(false);
  const [landed, setLanded] = useState(!handle);

  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    let live: Awaited<ReturnType<typeof resolveHandleLive>> | null = null;
    setStatus("resolving");
    setZone(null);
    setDropping(false);
    setLanded(false);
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

  // The profile's tint (a txt:theme record holding {hue, strength, icons}); the
  // ?theme= preview tints the shell before (and without) any resolve. Default
  // (untinted, neutral) until a themed zone lands. Web renders light mode.
  const themeRec = (zone?.records ?? []).find((r) => r.type === "txt" && r.key === "theme");
  const themeVal = themeRec ? (Array.isArray(themeRec.value) ? themeRec.value[0] : String(themeRec.value)) : null;
  const tint = resolveTint(parseThemeValue(themeQuery ?? themeVal), handle ?? "", false);

  // Safety net: never strand the viewer on the loader if the drop never lands.
  useEffect(() => {
    if (!handle) return;
    const t = setTimeout(() => { setDropping(true); setLanded(true); }, 9000);
    return () => clearTimeout(t);
  }, [handle]);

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
      style={{
        ...WRAP,
        // Untinted profiles use the neutral design; a tint colours the page +
        // the header wash. Cards stay white, text stays ink, seals stay orange.
        background: tint.isDefault
          ? "#F5F5F7"
          : `radial-gradient(120% 375px at 50% -50px, ${tint.wash}, ${tint.page})`,
        color: tint.text,
        position: "relative",
      }}
    >
      {/* The resolve loader: the keyname's own avatar, turning. When the resolve
          settles it drops into the profile's header-seal spot (or fades, if the
          name isn't found) and the content reveals underneath. */}
      {handle && !landed && (
        <AvatarResolveLoader
          name={handle}
          done={status !== "resolving"}
          found={status === "found"}
          bg={tint.isDefault ? "#F5F5F7" : tint.page}
          onDropStart={() => setDropping(true)}
          onFinished={() => setLanded(true)}
        />
      )}

      <header style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 20px" }}>
        <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: "#1C1917", textDecoration: "none" }}><Logo height={36} /></a>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button id="profile-share" type="button" aria-label="Share this profile" style={{ height: 40, padding: "0 16px 0 12px", border: 0, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5" /></svg>
            <span>Share</span>
          </button>
          <a href="/#get" style={{ display: "inline-flex", alignItems: "center", height: 40, padding: "0 16px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(0, 0, 0, 0.08)", color: "#1C1917", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>Get the app</a>
        </div>
      </header>

      <main style={{ ...MAIN, position: "relative" }}>
        {/* The resolved content is mounted under the loader the moment it settles
            (so the loader can measure the header seal to land on), then revealed —
            fading and rising in as the avatar drops — once the drop begins. */}
        <div
          style={{
            opacity: !handle || dropping || landed ? 1 : 0,
            transform: !handle || dropping || landed ? "none" : "translateY(10px)",
            transition: "opacity 560ms ease 120ms, transform 560ms ease 120ms",
            display: "flex",
            flexDirection: "column",
            gap: 28,
          }}
        >
          {!handle ? (
            <NotFound handle={rawHandle} invalid />
          ) : status === "resolving" ? (
            // The loader covers this; nothing to paint underneath yet.
            null
          ) : status === "found" && data ? (
            <ProfileView data={data} tint={tint} hideAvatar={!landed} />
          ) : status === "error" ? (
            <NotFound handle={handle} error />
          ) : (
            <NotFound handle={handle} />
          )}
        </div>
      </main>

      <footer style={{ position: "relative", marginTop: "auto", padding: "8px 20px 40px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
        <a href="/app?add=shop" style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 46, padding: "0 20px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get your own keyname</a>
        <p style={{ margin: 0, fontSize: 13, color: "#6E6E73" }}>One keyname for your socials, payments and keys</p>
      </footer>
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
