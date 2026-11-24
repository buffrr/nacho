"use client";

import { useEffect, useRef, useState } from "react";
import { searchHandles } from "@/lib/atbitcoinClient";
import { nextScriptPubkey, nextDerivedPath } from "@/lib/keys";
import { POST_PREFIX } from "@/lib/prove/match";
import { parseTweetUrl } from "@/lib/prove/capture";
import { addPendingRecord, type PendingRecord } from "./pendingRecords";
import type { WebSession } from "./types";

// Claim a FREE @bitcoin handle by proving a qualifying social account. Verify,
// issue + redeem all happen on our server (POST /api/claim); this is the wizard.
// Lives in /app because claiming binds the handle to the keystore's next key.

type ClaimPlatform = "x" | "hackernews" | "stackernews";

// Icon tile per platform (36×36, matching the design mockup): X = black with
// the X mark; HN / SN = neutral tile with a 2-letter monogram.
function PlatIcon({ id }: { id: ClaimPlatform }) {
  const base = { flex: "0 0 36px", width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" } as const;
  if (id === "x") {
    return (
      <span aria-hidden="true" style={{ ...base, background: "#111111", color: "#fff" }}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-7.6 8.7L23 22h-6.2l-4.9-6.4L6.3 22H3l8.2-9.3L2 2h6.3l4.4 5.8z" /></svg>
      </span>
    );
  }
  return (
    <span aria-hidden="true" style={{ ...base, background: "#EFE9E1", color: "#1C1917", fontSize: 12, fontWeight: 700 }}>
      {id === "hackernews" ? "HN" : "SN"}
    </span>
  );
}

const PLATFORMS: {
  id: ClaimPlatform;
  label: string;
  need: string;
  shortReq: string;
  where: string;
  accountLabel: string;
  placeholder: string;
}[] = [
  { id: "x", label: "X", need: "1,000+ followers and a 1-year-old account", shortReq: "1,000+ followers",
    where: "your X bio (Settings → Profile)", accountLabel: "X username", placeholder: "username" },
  { id: "hackernews", label: "Hacker News", need: "250+ karma", shortReq: "250+ karma",
    where: "the “about” box on your HN profile", accountLabel: "HN username", placeholder: "username" },
  { id: "stackernews", label: "Stacker News", need: "100,000+ sats stacked", shortReq: "100,000+ sats",
    where: "your Stacker News bio", accountLabel: "SN username", placeholder: "username" },
];

const MIN_NAME_LEN = 5;
const SPACE = "@bitcoin";

const proofText = (handle: string) => `${POST_PREFIX}${handle} on nacho. nacho.io/${handle}`;

// The account just proven becomes a record on the new name (pre-filled once it's
// live). X carries its tweet proof so the record shows verified; HN verifies via
// the profile line after publish; SN is a plain record (no portable seal).
function buildPendingRecord(
  handle: string,
  platform: ClaimPlatform,
  account: string,
  tweetUrl: string,
): PendingRecord | null {
  const acct = account.replace(/^@/, "").trim();
  if (platform === "x") {
    const parsed = parseTweetUrl(tweetUrl);
    const author = parsed?.account || acct;
    if (!author) return null;
    return {
      handle,
      type: "txt",
      key: "x",
      value: parsed?.tweetId ? [author, `tweet:${parsed.tweetId}`] : [author],
    };
  }
  if (!acct) return null;
  return { handle, type: "txt", key: platform === "hackernews" ? "hackernews" : "stackernews", value: [acct] };
}

export default function ClaimFreeView({
  session,
  onSessionChange,
  onBack,
  onPaidInstead,
}: {
  session: WebSession;
  onSessionChange: (s: WebSession) => void;
  onBack: () => void;
  onPaidInstead?: () => void;
}) {
  const [step, setStep] = useState<"name" | "verify" | "done">("name");
  const [name, setName] = useState("");
  const [avail, setAvail] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [platform, setPlatform] = useState<ClaimPlatform | null>(null);
  const [account, setAccount] = useState("");
  const [tweetUrl, setTweetUrl] = useState(""); // X only
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [claimedHandle, setClaimedHandle] = useState("");

  const cleanName = name.trim().toLowerCase().replace(/@bitcoin$/, "");
  const handle = cleanName ? `${cleanName}${SPACE}` : "";
  const tooShort = cleanName.length > 0 && cleanName.length < MIN_NAME_LEN;
  const nameOk = /^[a-z0-9][a-z0-9-]{0,61}$/.test(cleanName) && !tooShort;

  const canDerive = typeof session.xpub === "string";
  const plat = PLATFORMS.find((p) => p.id === platform) ?? null;

  // Debounced advisory availability (the authoritative check is at claim time).
  const seq = useRef(0);
  useEffect(() => {
    if (!nameOk) {
      setAvail("idle");
      return;
    }
    setAvail("checking");
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const matches = await searchHandles(cleanName);
        if (mine !== seq.current) return;
        const hit = matches.find((x) => x.handle?.toLowerCase() === handle);
        setAvail(hit && hit.status !== "available" ? "taken" : "available");
      } catch {
        if (mine === seq.current) setAvail("available"); // don't block on a flaky check
      }
    }, 450);
    return () => clearTimeout(t);
  }, [cleanName, nameOk, handle]);

  const copyProof = async () => {
    try {
      await navigator.clipboard.writeText(proofText(handle));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked — the text is on screen to copy manually */
    }
  };

  const messageFor = (reason: string, metric?: Record<string, number>): string => {
    switch (reason) {
      case "no_proof":
        return platform === "x"
          ? "We couldn't verify that tweet. Make sure it's posted and starts with the line above (or the keyname is in your display name), then paste its link again."
          : `We couldn't find the verification line on your ${plat?.label} account yet. Make sure you saved it, then check again.`;
      case "below_threshold": {
        const need = plat?.need ?? "the free tier";
        const have =
          metric && "followers" in metric
            ? ` (you have ${metric.followers?.toLocaleString()} followers)`
            : metric && "karma" in metric
              ? ` (you have ${metric.karma?.toLocaleString()} karma)`
              : metric && "sats" in metric
                ? ` (you have ${metric.sats?.toLocaleString()} sats)`
                : "";
        return `This account doesn't meet the free tier — it needs ${need}${have}. You can still get ${handle} for $25.`;
      }
      case "account_not_found":
        return `We couldn't find that ${plat?.label} account. Check the username and try again.`;
      case "handle_taken":
      case "handle_unavailable":
        return `${handle} was just taken. Pick another keyname.`;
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

  const submit = async () => {
    setError("");
    if (!canDerive) {
      setError("Sign in with your seed phrase or passkey to get a keyname.");
      return;
    }
    if (!platform) return setError("Choose an account to verify.");
    if (!account.trim()) return setError(`Enter your ${plat?.accountLabel}.`);
    if (platform === "x" && !tweetUrl.trim()) return setError("Paste the link to your verification tweet.");

    setBusy(true);
    const path = nextDerivedPath(session.handles);
    const script = nextScriptPubkey(session.xpub!, session.handles);
    try {
      const res = await fetch("/api/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          handle,
          platform,
          account: account.trim(),
          script_pubkey: script,
          ...(platform === "x" ? { proof: tweetUrl.trim() } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        handle?: string;
        reason?: string;
        metric?: Record<string, number>;
      };
      if (res.ok && data.ok && data.handle) {
        if (!session.handles.some((h) => h.handle === data.handle)) {
          onSessionChange({ ...session, handles: [...session.handles, { handle: data.handle, path }] });
        }
        // Pre-fill the proven account as a record once the name goes live.
        const rec = platform && buildPendingRecord(data.handle, platform, account.trim(), tweetUrl.trim());
        if (rec) addPendingRecord(rec);
        setClaimedHandle(data.handle);
        setStep("done");
      } else {
        setError(messageFor(data.reason ?? "error", data.metric));
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  // ── Done ────────────────────────────────────────────────────────────────────
  if (step === "done") {
    return (
      <>
        <header className="mg-head">
          <button className="mg-link-btn" onClick={onBack}>‹ Handles</button>
          <div className="mg-row-handle" style={{ fontSize: 16 }}>Get a keyname</div>
        </header>
        <div className="mg-card">
          <h1 className="mg-title" style={{ fontSize: 22 }}>{claimedHandle} is yours</h1>
          <p className="mg-sub" style={{ marginBottom: 0 }}>
            It's bound to a new key in this keystore and now appears in your keynames.
            Registration commits on the network shortly (usually within a few hours).
            {plat ? ` Your ${plat.label} account is lined up as a record — open ${claimedHandle} once it's live to publish it in a tap.` : " You can start adding records once it's live."}
          </p>
        </div>
        <button className="mg-btn mg-btn--primary" style={{ marginTop: 16 }} onClick={onBack}>Done</button>
      </>
    );
  }

  // ── Name step ───────────────────────────────────────────────────────────────
  if (step === "name") {
    return (
      <>
        <header className="mg-head">
          <button className="mg-link-btn" onClick={onBack}>‹ Handles</button>
          <div className="mg-row-handle" style={{ fontSize: 16 }}>Get a free keyname</div>
        </header>

        <div className="mg-card">
          <p className="mg-sub">
            Pick a name. It's free with a verified X, Hacker News or Stacker News account,
            or $25 once.
          </p>
          <label className="mg-field" style={{ marginBottom: 0 }}>
            <span className="mg-field-label">Your keyname</span>
            <div style={{ display: "flex", alignItems: "center", gap: 2, height: 56, padding: "0 20px", background: "var(--bg)", borderRadius: 999 }}>
              <input
                value={name}
                onChange={(e) => setName(e.target.value.replace(/\s+/g, ""))}
                placeholder="yourname"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                style={{ flex: "1 1 auto", minWidth: 0, height: 44, border: 0, outline: 0, background: "transparent", font: "inherit", fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em", color: "#1C1917" }}
              />
              <span aria-hidden="true" style={{ flex: "0 0 auto", fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em", color: "#9b9284", whiteSpace: "nowrap" }}>
                {SPACE}
              </span>
            </div>
          </label>

          <div style={{ minHeight: 22, marginTop: 10, fontSize: 14 }}>
            {tooShort ? (
              <span style={{ color: "#b4540f" }}>Short keynames (4 or fewer) are paid-only.</span>
            ) : avail === "checking" ? (
              <span style={{ color: "#9b9284" }}>Checking…</span>
            ) : avail === "available" ? (
              <span style={{ color: "#197a43" }}>✓ {handle} looks available</span>
            ) : avail === "taken" ? (
              <span style={{ color: "#b4540f" }}>{handle} is taken — try another</span>
            ) : null}
          </div>
        </div>

        <button
          className="mg-btn mg-btn--primary"
          style={{ marginTop: 16 }}
          disabled={!nameOk || avail === "taken" || avail === "checking"}
          onClick={() => { setError(""); setStep("verify"); }}
        >
          Continue
        </button>

        {onPaidInstead && (
          <button className="mg-btn mg-btn--ghost" style={{ marginTop: 10 }} onClick={onPaidInstead}>
            Buy a keyname instead
          </button>
        )}
      </>
    );
  }

  // ── Verify step ─────────────────────────────────────────────────────────────
  return (
    <>
      <header className="mg-head">
        <button className="mg-link-btn" onClick={() => { setError(""); setStep("name"); }}>‹ Back</button>
        <div className="mg-row-handle" style={{ fontSize: 16 }}>Verify to get {handle}</div>
      </header>

      <div className="mg-card">
        <p className="mg-section-label" style={{ margin: "0 0 10px" }}>Which account?</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {PLATFORMS.map((p) => {
            const on = platform === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => { setPlatform(p.id); setError(""); }}
                style={{
                  flex: "1 1 150px", minWidth: 0, display: "flex", alignItems: "center", gap: 10,
                  minHeight: 68, padding: "10px 12px", border: 0, borderRadius: 18, textAlign: "left",
                  cursor: "pointer", font: "inherit", color: "#1C1917",
                  background: on ? "#FFFFFF" : "#FBF6EF",
                  boxShadow: on ? "inset 0 0 0 2px #1C1917" : "inset 0 0 0 2px rgba(28,25,23,0)",
                  transition: "box-shadow .18s ease, background .18s ease",
                }}
              >
                <PlatIcon id={p.id} />
                <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 16, fontWeight: 600 }}>{p.label}</span>
                  <span style={{ fontSize: 13, lineHeight: 1.35, color: "#6F6860" }}>{p.shortReq}</span>
                </span>
              </button>
            );
          })}
        </div>

        {plat && (
          <>
            <label className="mg-field" style={{ marginTop: 16, marginBottom: 0 }}>
              <span className="mg-field-label">{plat.accountLabel}</span>
              <input
                className="mg-input"
                value={account}
                onChange={(e) => { setAccount(e.target.value); setError(""); }}
                placeholder={plat.placeholder}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={busy}
              />
            </label>

            <p className="mg-section-label" style={{ margin: "16px 0 8px" }}>
              {plat.id === "x" ? "Post this tweet" : `Add this line to ${plat.where}`}
            </p>
            <div
              style={{
                background: "var(--bg)", border: 0, borderRadius: 18,
                padding: "16px 16px 16px 20px", fontSize: 16, lineHeight: 1.5,
                overflowWrap: "anywhere", color: "#1C1917",
              }}
            >
              {proofText(handle)}
            </div>
            {plat.id === "x" ? (
              <>
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button className="mg-btn mg-btn--white mg-btn--sm" onClick={copyProof}>
                    {copied ? "Copied ✓" : "Copy tweet"}
                  </button>
                  <a
                    className="mg-btn mg-btn--white mg-btn--sm"
                    href={`https://x.com/intent/post?text=${encodeURIComponent(proofText(handle))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
                  >
                    Open X composer ↗
                  </a>
                </div>
                <label className="mg-field" style={{ marginTop: 16, marginBottom: 0 }}>
                  <span className="mg-field-label">Paste the tweet link</span>
                  <input
                    className="mg-input"
                    value={tweetUrl}
                    onChange={(e) => { setTweetUrl(e.target.value); setError(""); }}
                    placeholder="https://x.com/you/status/…"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    disabled={busy}
                  />
                </label>
                <p className="mg-note" style={{ margin: "10px 2px 0" }}>
                  Or put {handle} in your X display name and paste any tweet. You can undo it after — you keep the name.
                </p>
              </>
            ) : (
              <>
                <button className="mg-btn mg-btn--white mg-btn--sm" style={{ marginTop: 10 }} onClick={copyProof}>
                  {copied ? "Copied ✓" : "Copy line"}
                </button>
                <p className="mg-note" style={{ margin: "10px 2px 0" }}>
                  You can remove the line after you&apos;re verified — you keep the name.
                </p>
              </>
            )}
          </>
        )}
      </div>

      {error && <p className="mg-err">{error}</p>}

      <button
        className="mg-btn mg-btn--primary"
        style={{ marginTop: 16 }}
        disabled={busy || !platform || !account.trim() || (platform === "x" && !tweetUrl.trim())}
        onClick={submit}
      >
        {busy ? <span className="mg-spin" /> : null}
        {busy ? "Verifying…" : "Check and get"}
      </button>

      {onPaidInstead && !busy && (
        <button className="mg-btn mg-btn--ghost" style={{ marginTop: 10 }} onClick={onPaidInstead}>
          None of these — buy for $25
        </button>
      )}
    </>
  );
}
