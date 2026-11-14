import type { Metadata } from "next";
import { Suspense } from "react";
import { peek, displayRecords, isSovereign, seqUpdatedAt, normalizeHandle, RELAY_HOST } from "@/lib/peek";
import { Logo } from "../Logo";
import { initials, hueFor, type Data } from "../ProfileCard";
import { ProfileView } from "./ProfileView";
import "../profile.css";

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

export default async function HandlePage({ params }: { params: Promise<Params> }) {
  const { handle: raw } = await params;
  const handle = normalizeHandle(raw);

  return (
    <div className="lp-profile" style={WRAP}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 20px" }}>
        <a href="/" aria-label="nacho" style={{ display: "flex", alignItems: "center", minHeight: 44, color: "#1C1917", textDecoration: "none" }}><Logo height={36} /></a>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button id="profile-share" type="button" aria-label="Share this profile" style={{ width: 44, height: 44, border: 0, borderRadius: "50%", background: "transparent", color: "#1C1917", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5" /></svg>
          </button>
          <a href="/#get" style={{ display: "inline-flex", alignItems: "center", height: 40, padding: "0 16px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.08)", color: "#1C1917", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>Get the app</a>
        </div>
      </header>

      <main style={MAIN}>
        {handle ? (
          <Suspense key={handle} fallback={<Skeleton handle={handle} />}>
            <HandleBody handle={handle} />
          </Suspense>
        ) : (
          <NotFound handle={raw} invalid />
        )}
      </main>

      <footer style={{ marginTop: "auto", padding: "8px 20px 40px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
        <a href="/#get" style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 46, padding: "0 20px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Get your own handle</a>
        <p style={{ margin: 0, fontSize: 13, color: "#6F6860" }}>One handle for your socials, payments and keys</p>
      </footer>
    </div>
  );
}

async function HandleBody({ handle }: { handle: string }) {
  const zone = await peek(handle);
  if (!zone) return <NotFound handle={handle} />;
  const data: Data = {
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
  };
  return <ProfileView data={data} />;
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
        {invalid ? "That isn't a handle. Handles look like name@example — e.g. grace@key." : "We couldn't find this handle. It may be unregistered."}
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
