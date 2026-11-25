"use client";

import { useState, type CSSProperties } from "react";
import { nextScriptPubkey, nextDerivedPath } from "@/lib/keys";
import { POST_PREFIX } from "@/lib/prove/match";
import { parseTweetUrl } from "@/lib/prove/capture";
import { addPendingRecord, type PendingRecord } from "./pendingRecords";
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
  badge: { bg: string; fg: string; text?: string };
};
const PLATFORMS: Plat[] = [
  { id: "x", label: "X", reqShort: "1,000+ followers", need: "1,000+ followers and a 1-year-old account", userLabel: "X username", how: "Post this tweet", badge: { bg: "#111111", fg: "#FFFFFF" } },
  { id: "hackernews", label: "Hacker News", reqShort: "250+ karma", need: "250+ karma", userLabel: "HN username", how: "Add this to your HN “about”", badge: { bg: "#FF6600", fg: "#FFFFFF", text: "HN" } },
  { id: "stackernews", label: "Stacker News", reqShort: "100,000+ sats", need: "100,000+ sats stacked", userLabel: "SN username", how: "Add this to your SN bio", badge: { bg: "#FADA5E", fg: "#111111", text: "SN" } },
];

function Badge({ p, size = 34 }: { p: Plat; size?: number }) {
  return (
    <span aria-hidden="true" style={{ flex: `0 0 ${size}px`, width: size, height: size, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, background: p.badge.bg, color: p.badge.fg }}>
      {p.badge.text ?? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M5 4l14 16M19 4L5 20" /></svg>}
    </span>
  );
}

const proofText = (handle: string) => `${POST_PREFIX}${handle} on nacho. nacho.io/${handle}`;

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
  // X is the default pick (the most common), so the prove step is ready to go.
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
          ? "We couldn't verify that tweet. Make sure it's posted and starts with the line above (or the keyname is in your display name), then paste its link again."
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
        // Paid items remain → go pay for them; otherwise show the "it's yours" step.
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

  const initial = (name || "y").charAt(0);

  const stepPill = (n: 1 | 2 | 3, label: string) => {
    const idx = step === "done" ? 3 : 2;
    const done = n < idx;
    const active = n === idx;
    const bg = active ? "#1C1917" : done ? "#E3F3E8" : "#F3ECE1";
    const fg = active ? "#FFFFFF" : done ? "#197A43" : "#9B9284";
    const nbg = active ? "#FFFFFF" : done ? "#23995A" : "#E4DACC";
    const nfg = active ? "#111111" : done ? "#FFFFFF" : "#9B9284";
    return (
      <li key={n} style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 32, padding: "0 14px 0 6px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: bg, color: fg }}>
        <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", fontSize: 12, background: nbg, color: nfg }}>{done ? "✓" : n}</span>
        {label}
      </li>
    );
  };

  const bigBtn: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", width: "100%", boxSizing: "border-box", height: 56, padding: "0 24px", border: 0, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", font: "inherit", fontSize: 17, fontWeight: 600, cursor: "pointer", textDecoration: "none" };

  // ── It's yours (free only) ───────────────────────────────────────────────
  if (step === "done") {
    return (
      <>
        <style>{`@keyframes nachoRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes nachoConf{0%{transform:translateY(-12px) rotate(0);opacity:1}100%{transform:translateY(340px) rotate(360deg);opacity:0}}.cf-conf i{position:absolute;top:-12px;border-radius:2px;animation:nachoConf 1.4s ease-in forwards}`}</style>
        <div style={{ position: "relative", overflow: "hidden", marginTop: 8, padding: "56px 24px 40px", borderRadius: 32, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 18, animation: "nachoRise 0.4s both" }}>
          <div className="cf-conf" aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 0 }}>
            {([["6%", "#EE5A5A", 0, 10, 14], ["16%", "#111", 0.15, 8, 8], ["27%", "#5B2E7A", 0.05, 12, 8], ["38%", "#23995A", 0.25, 8, 14], ["50%", "#E66C1A", 0.1, 10, 10], ["61%", "#EE5A5A", 0.3, 8, 12], ["72%", "#2A2C5A", 0.02, 12, 8], ["83%", "#23995A", 0.2, 9, 13], ["93%", "#111", 0.12, 8, 8]] as const).map(([left, bg, d, w, h], i) => (
              <i key={i} style={{ left, background: bg, animationDelay: `${d}s`, width: w, height: h }} />
            ))}
          </div>
          <div style={{ boxSizing: "border-box", width: "100%", maxWidth: 320, display: "flex", flexDirection: "column", gap: 18, padding: 24, borderRadius: 24, background: "#FFD25A", border: "2.5px solid #111", boxShadow: "0 6px 0 #111", color: "#111", fontFamily: "Lexend, Inter, sans-serif", transform: "rotate(-2deg)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 54, height: 54, borderRadius: "50%", background: "#EE5A5A", border: "2.5px solid #111", fontSize: 24, fontWeight: 800, textTransform: "uppercase" }}>{initial}</span>
              <span style={{ display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 999, border: "2px solid #111", background: "#FFF6D6", fontSize: 13, fontWeight: 700 }}>Yours</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 34, lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.03em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
              <span style={{ fontSize: 18, fontWeight: 600, color: "#5A4300" }}>{suffix}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 52, padding: "0 14px", borderRadius: 14, border: "2.5px solid #111", background: "#FFFFFF", fontSize: 15, fontWeight: 700 }}>
              <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" style={{ flex: "0 0 26px" }}><rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" /><rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" /><path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span>{claimedPlat?.label} verified</span>
            </div>
          </div>
          <h1 style={{ margin: "18px 0 0", fontSize: "clamp(30px, 5vw, 40px)", lineHeight: 1.08, fontWeight: 700, letterSpacing: "-0.035em" }}>{handle} is yours</h1>
          <p style={{ margin: 0, maxWidth: 440, fontSize: 17, lineHeight: 1.5, color: "#3D3833" }}>For good. Your {claimedPlat?.label} account already shows as verified on your page.</p>
          <div style={{ width: "100%", maxWidth: 480, marginTop: 8, display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" onClick={() => (onSetup ? onSetup(handle) : onBack())} style={{ ...bigBtn, flex: "1 1 200px", width: "auto" }}>Set up your page</button>
            <button type="button" onClick={onBack} style={{ ...bigBtn, flex: "1 1 200px", width: "auto", background: "#F6F2EC", color: "#1C1917" }}>Add another keyname</button>
          </div>
        </div>
      </>
    );
  }

  // ── Prove an account ─────────────────────────────────────────────────────
  return (
    <>
      <style>{`@keyframes nachoRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <ol aria-label="Steps" style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 8 }}>
          {stepPill(1, "Choose keynames")}
          {stepPill(2, "Prove an account")}
          {stepPill(3, "It's yours")}
        </ol>

        <div style={{ display: "flex", flexWrap: "wrap-reverse", alignItems: "flex-end", gap: "40px 56px" }}>
          <div style={{ flex: "1 1 440px", minWidth: 0, display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <button type="button" onClick={onBack} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, marginLeft: -4, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 15, fontWeight: 500, color: "#6F6860", cursor: "pointer" }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
                Back to cart
              </button>
              <h1 style={{ margin: 0, fontSize: "clamp(28px, 4.5vw, 38px)", lineHeight: 1.08, fontWeight: 700, letterSpacing: "-0.035em" }}>Prove an account</h1>
              <p style={{ margin: "8px 0 0", fontSize: 17, lineHeight: 1.5, color: "#3D3833" }}>Prove one account you own and <strong style={{ fontWeight: 600, color: "#1C1917" }}>{handle}</strong> is free. It also shows as verified on your page.</p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: "#3D3833" }}>Which account?</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {PLATFORMS.map((p) => {
                  const on = platform === p.id;
                  return (
                    <button key={p.id} type="button" onClick={() => { setPlatform(p.id); setError(""); }} aria-pressed={on} style={{ flex: "1 1 150px", minWidth: 0, display: "flex", alignItems: "center", gap: 10, minHeight: 64, padding: "10px 12px", border: 0, borderRadius: 18, background: "#FFFFFF", boxShadow: on ? "inset 0 0 0 2px #1C1917" : "inset 0 0 0 1px #E3DACE", color: "#1C1917", font: "inherit", textAlign: "left", cursor: "pointer", transition: "box-shadow .18s ease" }}>
                      <Badge p={p} />
                      <span style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                        <span style={{ fontSize: 15, fontWeight: 600 }}>{p.label}</span>
                        <span style={{ fontSize: 13, color: "#6F6860" }}>{p.reqShort}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {plat && (
              <div style={{ display: "flex", flexDirection: "column", gap: 22, animation: "nachoRise 0.3s both" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <label htmlFor="cuser" style={{ fontSize: 14, fontWeight: 600, color: "#3D3833" }}>{plat.userLabel}</label>
                  <input id="cuser" value={account} onChange={(e) => { setAccount(e.target.value); setError(""); }} placeholder="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy} style={{ boxSizing: "border-box", width: "100%", height: 56, padding: "0 22px", border: 0, outline: 0, borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #E3DACE", font: "inherit", fontSize: 17, fontWeight: 600, color: "#1C1917" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: "#3D3833" }}>{plat.id === "x" ? "Prove it on X" : plat.how}</span>
                  {plat.id === "x" && (
                    <p style={{ margin: "0 0 2px", fontSize: 14, lineHeight: 1.5, color: "#6F6860" }}>
                      Add <strong style={{ fontWeight: 600, color: "#1C1917" }}>{handle}</strong> to your X display name, or post the tweet below — then paste a link to any of your tweets.
                    </p>
                  )}
                  <div style={{ boxSizing: "border-box", borderRadius: 20, background: "#111111", color: "#FFFFFF", padding: "18px 18px 18px 20px", display: "flex", flexDirection: "column", gap: 14, boxShadow: "0 14px 30px rgba(20, 15, 10, 0.18)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: "50%", background: "#EE5A5A", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "#111", textTransform: "uppercase" }}>{initial}</span>
                      <span style={{ fontSize: 14, color: "#B9B2A9" }}>Your {plat.label} account</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5, overflowWrap: "anywhere" }}>Verifying myself: I am {handle}<br /><span style={{ color: "#9CC4FF" }}>nacho.io/{handle}</span></p>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button type="button" onClick={copyProof} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 18px", border: 0, borderRadius: 999, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", background: "#FFFFFF", color: "#111111" }}>{copied ? "Copied ✓" : plat.id === "x" ? "Copy tweet" : "Copy line"}</button>
                      {plat.id === "x" && (
                        <a href={`https://x.com/intent/post?text=${encodeURIComponent(proofText(handle))}`} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 18px", borderRadius: 999, fontSize: 14, fontWeight: 600, textDecoration: "none", background: "rgba(255,255,255,0.14)", color: "#FFFFFF" }}>Open X composer ↗</a>
                      )}
                    </div>
                  </div>
                  {plat.id === "x" && (
                    <input value={tweetUrl} onChange={(e) => { setTweetUrl(e.target.value); setError(""); }} placeholder="Paste a link to any of your tweets" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy} style={{ boxSizing: "border-box", width: "100%", height: 52, padding: "0 20px", border: 0, outline: 0, borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #E3DACE", font: "inherit", fontSize: 15, color: "#1C1917" }} />
                  )}
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#6F6860", padding: "0 6px" }}>Leave it up — it&apos;s how anyone can check the account is really yours on your page. The keyname itself is yours for good.</p>
                </div>
                {error && <p className="mg-err" style={{ margin: 0 }}>{error}</p>}
                <button type="button" onClick={claim} disabled={busy || !account.trim() || (platform === "x" && !tweetUrl.trim())} style={{ ...bigBtn, opacity: busy || !account.trim() || (platform === "x" && !tweetUrl.trim()) ? 0.5 : 1 }}>{busy ? "Verifying…" : hasPaid ? "Check, then pay for the rest" : "Check and get it"}</button>
              </div>
            )}
            <p style={{ margin: 0, padding: "0 6px", fontSize: 15, color: "#6F6860" }}>
              None of these?{" "}
              <button type="button" onClick={onBack} style={{ padding: 0, border: 0, background: "transparent", font: "inherit", fontWeight: 600, color: "#1C1917", textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}>Pay for it instead</button>
            </p>
          </div>

          {/* Right: the free keyname preview */}
          <div style={{ flex: "0 1 320px", minWidth: 0, padding: "12px 8px 0", position: "sticky", top: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ boxSizing: "border-box", width: "100%", maxWidth: 320, display: "flex", flexDirection: "column", gap: 18, padding: 24, borderRadius: 24, background: "#FFD25A", border: "2.5px solid #111", boxShadow: "0 6px 0 #111", color: "#111", fontFamily: "Lexend, Inter, sans-serif", transform: "rotate(-2deg)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 54, height: 54, borderRadius: "50%", background: "#EE5A5A", border: "2.5px solid #111", fontSize: 24, fontWeight: 800, textTransform: "uppercase" }}>{initial}</span>
                <span style={{ display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 999, border: "2px solid #111", background: "#FFF6D6", fontSize: 13, fontWeight: 700 }}>Free</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                <span style={{ fontSize: 34, lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.03em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                <span style={{ fontSize: 18, fontWeight: 600, color: "#5A4300" }}>{suffix}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 52, padding: "0 14px", borderRadius: 14, border: "2.5px dashed rgba(17,17,17,.45)", fontSize: 14, fontWeight: 600, color: "#5A4300" }}>
                {plat ? `${plat.label} — shows as verified` : "Prove an account to claim it"}
              </div>
            </div>
            <p style={{ margin: 0, padding: "0 6px", fontSize: 13, lineHeight: 1.45, color: "#6F6860" }}>A preview. You choose the look later.</p>
          </div>
        </div>
      </div>
    </>
  );
}
