import type { Metadata } from "next";
import { peek, displayRecords, isSovereign, seqUpdatedAt, normalizeHandle, RELAY_HOST } from "@/lib/peek";
import { tokensFor } from "@/lib/theme/record";
import { toCssVars } from "@/lib/theme/web";
import { FONT_HREF } from "@/lib/theme/fonts";
import type { Tokens } from "@/lib/theme/theme";
import { Logo } from "../Logo";
import { initials, hueFor, type Data } from "../ProfileCard";
import { ProfileView } from "./ProfileView";
import "../profile.css";
import "@/lib/theme/theme.css";

type Params = { handle: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { handle: raw } = await params;
  const handle = normalizeHandle(raw) ?? raw;
  const description = "Own your address on the internet.";
  return {
    title: handle,
    description,
    openGraph: { title: handle, description, type: "profile" },
    twitter: { card: "summary_large_image", title: handle, description },
  };
}

const WRAP = {
  minHeight: "100vh",
  boxSizing: "border-box" as const,
  background: "linear-gradient(180deg, #FDF0E1 0px, #F6F2EC 460px)",
  color: "#1C1917",
  display: "flex",
  flexDirection: "column" as const,
};
const MAIN = {
  width: "100%",
  maxWidth: 440,
  margin: "0 auto",
  padding: "20px 16px 48px",
  boxSizing: "border-box" as const,
  display: "flex",
  flexDirection: "column" as const,
  gap: 28,
};

export default async function HandlePage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ [k: string]: string | string[] | undefined }>;
}) {
  const { handle: raw } = await params;
  const { theme: themeQ, fresh } = await searchParams;
  const handle = normalizeHandle(raw);

  // Resolve the theme SERVER-side so the first paint is already themed. Default
  // nacho tokens until a handle with a theme record loads; `?theme=<base>` previews.
  // `?fresh` (the editor's View-page link) bypasses the 60s peek cache so the
  // owner sees a just-published change immediately.
  const zone = handle ? await peek(handle, { fresh: fresh !== undefined }) : null;
  const t = tokensFor(zone?.records ?? [], typeof themeQ === "string" ? themeQ : null);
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
          relayHost: RELAY_HOST,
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
      {/* Load ONLY this theme's font (Inter is global). */}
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
        {!handle ? <NotFound handle={raw} invalid /> : !data ? <NotFound handle={handle} /> : <ProfileView data={data} t={t} />}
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

function NotFound({ handle, invalid }: { handle: string; invalid?: boolean }) {
  const hue = hueFor(handle);
  return (
    <section style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 14, padding: "24px 8px" }}>
      <div aria-hidden="true" style={{ width: 80, height: 80, borderRadius: "50%", background: `linear-gradient(180deg, hsl(${hue} 12% 74%), hsl(${hue} 10% 62%))`, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 600 }}>{initials(handle)}</div>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: "-0.03em", wordBreak: "break-word" }}>{handle}</h1>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#6F6860", maxWidth: 320 }}>
        {invalid ? "That isn't a keyname. Keynames look like name@example — e.g. grace@key." : "We couldn't find this keyname. It may be unregistered."}
      </p>
      {!invalid ? (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginTop: 4 }}>
          <a href="https://atbitcoin.com" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", height: 46, padding: "0 20px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Check if it&apos;s available</a>
          <a href="/#get" style={{ display: "inline-flex", alignItems: "center", height: 46, padding: "0 20px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.08)", color: "#1C1917", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get the app</a>
        </div>
      ) : null}
    </section>
  );
}
