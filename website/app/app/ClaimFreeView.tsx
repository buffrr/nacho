"use client";

import { useState, type CSSProperties } from "react";
import { nextScriptPubkey, nextDerivedPath } from "@/lib/keys";
import { claimPostText } from "@/lib/prove/match";
import { parseTweetUrl } from "@/lib/prove/capture";
import { addPendingRecord, type PendingRecord } from "./pendingRecords";
import { KeynameAvatar } from "../KeynameAvatar";
import type { WebSession } from "./types";

// Prove an account to get the cart's free keyname. The keyname is already chosen
// (made free in the cart), so this is just: prove an X / Hacker News / Stacker
// News account → it's yours. Verify, issue and redeem run on our server (POST
// /api/claim). "Back to cart" returns with the cart intact.

type ClaimPlatform = "x" | "hackernews" | "stackernews";

type Plat = {
  id: ClaimPlatform;
  label: string;
  reqShort: string;
  need: string;
  userLabel: string;
  how: string;
};
const PLATFORMS: Plat[] = [
  { id: "x", label: "X", reqShort: "1,000+ followers", need: "1,000+ followers and a 1-year-old account", userLabel: "X username", how: "Post this tweet" },
  { id: "hackernews", label: "Hacker News", reqShort: "250+ karma", need: "250+ karma", userLabel: "HN username", how: "Add this to your HN “about”" },
  { id: "stackernews", label: "Stacker News", reqShort: "100,000+ sats", need: "100,000+ sats stacked", userLabel: "SN username", how: "Add this to your SN bio" },
];

// The flat-ink platform chip (same language as the record chips).
function PlatChip({ id, size = 32 }: { id: ClaimPlatform; size?: number }) {
  return (
    <span aria-hidden="true" style={{ flex: "none", width: size, height: size, borderRadius: Math.round(size / 4), background: "#1C1917", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: Math.round(size * 0.34), fontWeight: 700, letterSpacing: "-0.02em" }}>
      {id === "x" ? (
        <svg width={Math.round(size * 0.5)} height={Math.round(size * 0.5)} viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-7.4 8.5L23.3 22h-6.8l-5.3-6.9L4.9 22H1.8l7.9-9L1 2h7l4.8 6.4L18.9 2zm-2.4 18h1.9L7.6 4H5.6l10.9 16z" /></svg>
      ) : id === "hackernews" ? "HN" : "SN"}
    </span>
  );
}

// The posted line: the claim phrase + an https link (https so X expands it into
// a preview card — a bare "nacho.io/x@y" can confuse the @ parser). No trailing
// period — the matcher scans for the phrase, so it verifies without one.
const proofText = (handle: string) => `${claimPostText(handle)} https://nacho.io/${handle}`;

function buildPendingRecord(handle: string, platform: ClaimPlatform, account: string, tweetUrl: string): PendingRecord | null {
  const acct = account.replace(/^@/, "").trim();
  if (platform === "x") {
    const parsed = parseTweetUrl(tweetUrl);
    const author = parsed?.account || acct;
    if (!author) return null;
    return { handle, type: "txt", key: "x", value: parsed?.tweetId ? [author, `tweet:${parsed.tweetId}`] : [author] };
  }
  if (!acct) return null;
  return { handle, type: "txt", key: platform === "hackernews" ? "hackernews" : "stackernews", value: [acct] };
}

export default function ClaimFreeView({
  handle,
  session,
  onSessionChange,
  onBack,
  hasPaid,
  onProvenContinue,
  onSetup,
}: {
  handle: string; // the keyname made free in the cart, e.g. "sam@bitcoin"
  session: WebSession;
  onSessionChange: (s: WebSession) => void;
  onBack: () => void; // ← back to cart (intact)
  hasPaid: boolean; // paid items remain → continue to checkout after proving
  onProvenContinue: () => void; // run checkout for the paid items
  onSetup?: (handle: string) => void; // open the editor for the claimed keyname
}) {
  const [step, setStep] = useState<"prove" | "done">("prove");
  const [platform, setPlatform] = useState<ClaimPlatform | null>("x");
  const [account, setAccount] = useState("");
  const [tweetUrl, setTweetUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [claimedPlat, setClaimedPlat] = useState<Plat | null>(null);

  const canDerive = typeof session.xpub === "string";
  const plat = PLATFORMS.find((p) => p.id === platform) ?? null;
  const name = handle.split("@")[0];
  const suffix = `@${handle.split("@")[1] ?? "bitcoin"}`;

  const copyProof = async () => {
    try {
      await navigator.clipboard.writeText(proofText(handle));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard blocked */ }
  };

  const messageFor = (reason: string, metric?: Record<string, number>): string => {
    switch (reason) {
      case "no_proof":
        return platform === "x"
          ? "We couldn't verify that tweet. Make sure it's posted and includes the line above (or the keyname is in your display name), then paste its link again."
          : `We couldn't find the verification line on your ${plat?.label} account yet. Make sure you saved it, then check again.`;
      case "below_threshold": {
        const need = plat?.need ?? "the free tier";
        const have = metric && "followers" in metric ? ` (you have ${metric.followers?.toLocaleString()} followers)`
          : metric && "karma" in metric ? ` (you have ${metric.karma?.toLocaleString()} karma)`
          : metric && "sats" in metric ? ` (you have ${metric.sats?.toLocaleString()} sats)` : "";
        return `This account doesn't meet the free tier — it needs ${need}${have}. Go back and pay for ${handle} instead.`;
      }
      case "account_not_found":
        return `We couldn't find that ${plat?.label} account. Check the username and try again.`;
      case "handle_taken":
      case "handle_unavailable":
        return `${handle} was just taken. Go back and pick another keyname.`;
      case "unavailable":
        return platform === "x"
          ? "X verification isn't available yet — try Hacker News or Stacker News, or check back soon."
          : "That service is unreachable right now. Try again in a moment.";
      case "rate_limited":
        return "Too many attempts. Wait a minute and try again.";
      case "short_name_paid":
        return "Short keynames (4 characters or fewer) are paid-only.";
      default:
        return "Something went wrong finishing up. Try again.";
    }
  };

  const claim = async () => {
    setError("");
    if (!canDerive) return setError("Sign in with your seed phrase or passkey to get a keyname.");
    if (!platform) return setError("Choose an account to verify.");
    if (!account.trim()) return setError(`Enter your ${plat?.userLabel}.`);
    if (platform === "x" && !tweetUrl.trim()) return setError("Paste the link to your verification tweet.");

    setBusy(true);
    const path = nextDerivedPath(session.handles);
    const script = nextScriptPubkey(session.xpub!, session.handles);
    try {
      const res = await fetch("/api/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ handle, platform, account: account.trim(), script_pubkey: script, ...(platform === "x" ? { proof: tweetUrl.trim() } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; handle?: string; reason?: string; metric?: Record<string, number> };
      if (res.ok && data.ok && data.handle) {
        if (!session.handles.some((h) => h.handle === data.handle)) {
          onSessionChange({ ...session, handles: [...session.handles, { handle: data.handle, path }] });
        }
        const rec = platform && buildPendingRecord(data.handle, platform, account.trim(), tweetUrl.trim());
        if (rec) addPendingRecord(rec);
        setClaimedPlat(plat);
        if (hasPaid) onProvenContinue();
        else setStep("done");
      } else {
        setError(messageFor(data.reason ?? "error", data.metric));
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const stepPill = (n: 1 | 2 | 3, label: string) => {
    const idx = step === "done" ? 3 : 2;
    const done = n < idx;
    const active = n === idx;
    const bg = active ? "#1C1917" : "#ECECEF";
    const fg = active ? "#FFFFFF" : "#9A9AA4";
    const nbg = active ? "#FFFFFF" : done ? "#23995A" : "#D1D1D6";
    const nfg = active ? "#1C1917" : "#FFFFFF";
    return (
      <li key={n} style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 34, padding: "0 14px 0 8px", borderRadius: 999, fontSize: 14, fontWeight: 600, background: bg, color: fg }}>
        <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 20, height: 20, borderRadius: "50%", fontSize: 12, fontWeight: 700, background: nbg, color: nfg }}>{done ? "✓" : n}</span>
        {label}
      </li>
    );
  };

  const stepper = (
    <ol aria-label="Progress" style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      {stepPill(1, "Choose keynames")}
      <span aria-hidden="true" style={{ width: 16, height: 1, background: "#D9D9DE" }} />
      {stepPill(2, "Prove or pay")}
      <span aria-hidden="true" style={{ width: 16, height: 1, background: "#D9D9DE" }} />
      {stepPill(3, "It's yours")}
    </ol>
  );

  const primaryBtn: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", width: "100%", boxSizing: "border-box", height: 50, padding: "0 26px", border: 0, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", font: "inherit", fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em", cursor: "pointer", textDecoration: "none" };
  const boardInput: CSSProperties = { boxSizing: "border-box", width: "100%", height: 48, padding: "0 14px", border: 0, outline: 0, borderRadius: 12, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #D9D9DE", font: "inherit", fontSize: 17, fontWeight: 500, color: "#1C1917" };

  // ── It's yours (free only) ───────────────────────────────────────────────
  if (step === "done") {
    return (
      <div style={{ width: "100%", maxWidth: 560, margin: "0 auto" }}>
        <style>{`@keyframes nachoRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes nachoConf{0%{transform:translateY(-12px) rotate(0);opacity:1}100%{transform:translateY(340px) rotate(360deg);opacity:0}}.cf-conf i{position:absolute;top:-12px;border-radius:2px;animation:nachoConf 1.4s ease-in forwards}`}</style>
        <div style={{ position: "relative", overflow: "hidden", padding: "48px 24px 36px", borderRadius: 16, background: "#FFFFFF", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 16, animation: "nachoRise 0.4s both" }}>
          <div className="cf-conf" aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 0 }}>
            {([["6%", "#EE5A5A", 0, 10, 14], ["16%", "#111", 0.15, 8, 8], ["27%", "#5B2E7A", 0.05, 12, 8], ["38%", "#23995A", 0.25, 8, 14], ["50%", "#E66C1A", 0.1, 10, 10], ["61%", "#EE5A5A", 0.3, 8, 12], ["72%", "#2A2C5A", 0.02, 12, 8], ["83%", "#23995A", 0.2, 9, 13], ["93%", "#111", 0.12, 8, 8]] as const).map(([left, bg, d, w, h], i) => (
              <i key={i} style={{ left, background: bg, animationDelay: `${d}s`, width: w, height: h }} />
            ))}
          </div>
          <KeynameAvatar name={handle} size={88} />
          <div>
            <h1 style={{ margin: 0, fontSize: "clamp(28px, 5vw, 36px)", lineHeight: 1.08, fontWeight: 700, letterSpacing: "-0.03em" }}>{handle} is yours</h1>
            <p style={{ margin: "8px 0 0", fontSize: 17, lineHeight: 1.5, color: "#6E6E73" }}>For good. Your {claimedPlat?.label} account already shows as verified on your page.</p>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, padding: "0 14px", borderRadius: 999, background: "#E3F3E9", color: "#197A43", fontSize: 14, fontWeight: 600 }}>
            <svg aria-hidden="true" width="18" height="18" viewBox="3 3 18 18"><rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" /><rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" /><path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {claimedPlat?.label} verified
          </div>
          <div style={{ width: "100%", marginTop: 8, display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" onClick={() => (onSetup ? onSetup(handle) : onBack())} style={{ ...primaryBtn, flex: "1 1 200px", width: "auto" }}>Set up your page</button>
            <button type="button" onClick={onBack} style={{ ...primaryBtn, flex: "1 1 200px", width: "auto", background: "#ECECEF", color: "#1C1917" }}>Add another keyname</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Prove an account ─────────────────────────────────────────────────────
  return (
    <div style={{ width: "100%", maxWidth: 1040, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
      <style>{`@keyframes nachoRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        {stepper}
        <button type="button" onClick={onBack} style={{ minHeight: 44, padding: "0 6px", border: 0, background: "transparent", color: "#1C1917", font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>Cancel</button>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 32 }}>
        {/* Left */}
        <div style={{ flex: "1 1 440px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <button type="button" onClick={onBack} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, marginLeft: -4, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 15, fontWeight: 500, color: "#6e6e73", cursor: "pointer" }}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
              Cart
            </button>
            <h1 style={{ margin: "4px 0 0", fontSize: 28, lineHeight: "34px", fontWeight: 700, letterSpacing: "-0.025em" }}>Prove an account</h1>
            <p style={{ margin: "8px 0 0", fontSize: 17, lineHeight: "24px", color: "#6E6E73" }}>One account is enough. It also shows as verified on your page.</p>
          </div>

          {/* Which account? */}
          <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h3 style={{ margin: 0, padding: "0 4px", fontSize: 15, lineHeight: "22px", fontWeight: 600, letterSpacing: "-0.005em" }}>Which account?</h3>
            <div role="radiogroup" aria-label="Which account" style={{ background: "#FFFFFF", borderRadius: 16, overflow: "hidden" }}>
              {PLATFORMS.map((p, i) => {
                const on = platform === p.id;
                return (
                  <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => { setPlatform(p.id); setError(""); }} style={{ position: "relative", display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 60, boxSizing: "border-box", padding: "8px 16px", border: 0, background: "transparent", font: "inherit", textAlign: "left", cursor: "pointer" }}>
                    {i > 0 && <span aria-hidden="true" style={{ position: "absolute", left: 60, right: 0, top: 0, height: 1, background: "#E5E5EA" }} />}
                    <PlatChip id={p.id} />
                    <span style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, letterSpacing: "-0.005em" }}>{p.label}</span>
                      <span style={{ fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>{p.reqShort}</span>
                    </span>
                    <span aria-hidden="true" style={{ marginLeft: "auto", flex: "none", width: 22, height: 22, boxSizing: "border-box", borderRadius: "50%", background: on ? "#1C1917" : "transparent", boxShadow: on ? "none" : "inset 0 0 0 1.5px #B8B8BE", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {on && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {plat && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20, animation: "nachoRise 0.3s both" }}>
              {/* Username */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label htmlFor="cuser" style={{ padding: "0 4px", fontSize: 13, lineHeight: "18px", fontWeight: 600, color: "#6E6E73" }}>{plat.userLabel}</label>
                <input id="cuser" value={account} onChange={(e) => { setAccount(e.target.value); setError(""); }} placeholder="@username" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy} style={boardInput} />
              </div>

              {/* Post this / proof card */}
              <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                <span style={{ fontSize: 13, lineHeight: "18px", fontWeight: 600, color: "#6E6E73" }}>{plat.id === "x" ? "Post this from your account" : plat.how}</span>
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 12px", padding: "12px 12px 12px 14px", borderRadius: 12, background: "#F5F5F7" }}>
                  <p style={{ margin: 0, flex: "1 1 160px", minWidth: 0, fontSize: 15, lineHeight: "22px", color: "#1C1917", overflowWrap: "anywhere" }}>
                    {claimPostText(handle)} <span style={{ color: "#6E6E73" }}>https://nacho.io/{handle}</span>
                  </p>
                  <button type="button" onClick={copyProof} style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 14px", border: 0, borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #D9D9DE", color: "#1C1917", font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                {plat.id === "x" && (
                  <a href={`https://x.com/intent/post?text=${encodeURIComponent(proofText(handle))}`} target="_blank" rel="noopener noreferrer" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, fontSize: 14, fontWeight: 600, color: "#6E6E73", textDecoration: "none" }}>
                    Open X composer
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M9 7h8v8" /></svg>
                  </a>
                )}
                {plat.id === "x" && (
                  <input value={tweetUrl} onChange={(e) => { setTweetUrl(e.target.value); setError(""); }} placeholder="Paste a link to any of your tweets" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy} style={{ ...boardInput, fontSize: 15, fontWeight: 400 }} />
                )}
                <p style={{ margin: 0, fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>You can remove it once you&apos;re verified. You keep the keyname.</p>
              </div>

              {error && <p className="mg-err" style={{ margin: 0 }}>{error}</p>}
              <button type="button" onClick={claim} disabled={busy || !account.trim() || (platform === "x" && !tweetUrl.trim())} style={{ ...primaryBtn, opacity: busy || !account.trim() || (platform === "x" && !tweetUrl.trim()) ? 0.5 : 1 }}>{busy ? "Verifying…" : hasPaid ? "Check, then pay for the rest" : "Check and get it"}</button>
            </div>
          )}
          <p style={{ margin: 0, padding: "0 4px", fontSize: 15, lineHeight: "22px", color: "#6E6E73" }}>
            None of these?{" "}
            <button type="button" onClick={onBack} style={{ padding: 0, border: 0, background: "transparent", font: "inherit", fontWeight: 600, color: "#1C1917", cursor: "pointer" }}>Pay for it instead</button>
          </p>
        </div>

        {/* Right: a clean preview of the free keyname */}
        <aside aria-label="Preview" style={{ flex: "1 1 300px", maxWidth: 360, minWidth: 0, display: "flex", flexDirection: "column", gap: 10, position: "sticky", top: 24 }}>
          <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <KeynameAvatar name={handle} size={48} />
              <span style={{ height: 26, padding: "0 10px", borderRadius: 999, background: "#E3F3E9", color: "#197A43", display: "inline-flex", alignItems: "center", fontSize: 13, fontWeight: 600 }}>Free</span>
            </div>
            <p style={{ margin: 0, fontSize: 22, lineHeight: "28px", fontWeight: 700, letterSpacing: "-0.02em" }}>{name}<span style={{ fontWeight: 400, color: "#6E6E73" }}>{suffix}</span></p>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 48, boxSizing: "border-box", padding: "8px 12px", borderRadius: 12, background: "#F5F5F7" }}>
              {plat ? <PlatChip id={plat.id} size={28} /> : <span style={{ flex: "none", width: 28, height: 28, borderRadius: 7, background: "#D1D1D6" }} />}
              <span style={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: "#6E6E73" }}>{plat ? `${plat.label}, waiting for your post` : "Prove an account to claim it"}</span>
            </div>
          </div>
          <p style={{ margin: 0, padding: "0 4px", fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>A preview. You choose the look later.</p>
        </aside>
      </div>
    </div>
  );
}
