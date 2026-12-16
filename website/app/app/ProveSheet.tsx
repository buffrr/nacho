"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { recordMeta } from "@/lib/records";
import { Icon } from "@/lib/icons";
import { provePlatform, type ProveStep } from "@/lib/prove/platforms";
import { proveCheck } from "@/lib/prove/check";
import { createTelegramChallenge, pollTelegramChallenge } from "@/lib/prove/telegram";
import type { ProofResult } from "@/lib/prove/types";

// Guided "prove you own this account" page (web port of the app's ProveRecord),
// built to the Verify board: one consistent layout per platform — chip + title,
// the account input, a numbered steps card (with inline Copy / Open controls),
// then Check. "Check" runs libveritas' account→handle verification on the server
// (/api/prove-check); on success we return the proof-augmented SIP-7 values so
// the record publishes already provable.
export default function ProveSheet({
  handle,
  platformId,
  initialAccount,
  onDone,
  onCancel,
}: {
  handle: string;
  platformId: string;
  initialAccount: string;
  // values = the SIP-7 value array to store ([account] or [account, proof]);
  // verified says whether it passed (for the row badge).
  onDone: (values: string[], verified: boolean) => void;
  onCancel: () => void;
}) {
  const platform = provePlatform(platformId);
  const [account, setAccount] = useState(initialAccount);
  const [methodId, setMethodId] = useState(platform?.methods[0]?.id ?? "");
  const [tweetUrl, setTweetUrl] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<ProofResult | null>(null);
  const [values, setValues] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [tgWaiting, setTgWaiting] = useState(false);
  const cancelled = useRef(false);
  useEffect(() => () => { cancelled.current = true; }, []);

  if (!platform) {
    return (
      <div style={{ width: "100%", maxWidth: 560, margin: "0 auto" }}>
        <p style={{ color: "#6E6E73" }}>This platform can&apos;t be verified yet.</p>
        <button type="button" onClick={onCancel} style={backLinkStyle}>‹ Back</button>
      </div>
    );
  }

  const meta = recordMeta("txt", platform.recordKey);
  const method = platform.methods.find((m) => m.id === methodId) ?? platform.methods[0];
  const ctx = { handle, account };
  const needsTweet = method.artifact === "tweetUrl";
  const isTelegram = method.artifact === "telegramNotary";
  const verified = result?.status === "verified";

  const copy = async () => {
    if (!method.copyText) return;
    try {
      await navigator.clipboard.writeText(method.copyText(ctx));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const check = async () => {
    setChecking(true);
    setResult(null);
    const out = await proveCheck({ platformId, account, handle, tweetUrl });
    setResult(out.result);
    setValues(out.values);
    setChecking(false);
  };

  // Telegram: start a bot challenge, open the Nacho bot, poll until the owner
  // confirms (the bot signs), then verify the returned proof and attach it.
  const verifyTelegram = async () => {
    setChecking(true);
    setTgWaiting(true);
    setResult(null);
    try {
      const ch = await createTelegramChallenge(handle);
      window.open(ch.link, "_blank", "noopener,noreferrer");
      const deadline = ch.expires_at * 1000;
      for (;;) {
        if (cancelled.current) return;
        if (Date.now() > deadline) {
          setResult({ status: "unavailable", message: "The verification link expired. Try again." });
          break;
        }
        await new Promise((r) => setTimeout(r, 2500));
        if (cancelled.current) return;
        const poll = await pollTelegramChallenge(ch.token);
        if (poll.status === "linked") {
          const att = poll.attestation;
          const out = await proveCheck({ platformId, account: att.username, handle, notaryBlob: att.blob });
          if (cancelled.current) return;
          setAccount(att.username);
          setResult(out.result);
          setValues(out.values);
          break;
        }
        if (poll.status === "declined") {
          setResult({ status: "failed", reason: "no_proof", message: "You cancelled the verification in Telegram." });
          break;
        }
        if (poll.status === "expired") {
          setResult({ status: "unavailable", message: "The verification link expired. Try again." });
          break;
        }
        // pending / opened → keep polling
      }
    } catch (e) {
      if (!cancelled.current) {
        setResult({ status: "unavailable", message: e instanceof Error ? e.message : "Couldn't start Telegram verification." });
      }
    } finally {
      if (!cancelled.current) {
        setChecking(false);
        setTgWaiting(false);
      }
    }
  };

  const saveUnverified = () => {
    const a = platform.normalizeAccount(account);
    if (!a) {
      setResult({ status: "failed", reason: "no_proof", message: `Enter your ${platform.label} ${platform.accountLabel.toLowerCase()} first.` });
      return;
    }
    onDone([a], false);
  };

  const resultLine = (): { ok: boolean; text: string } | null => {
    if (!result) return null;
    if (result.status === "verified") {
      const where = result.source.replace(/_/g, " ");
      return { ok: true, text: result.via === "notary" ? "Verified by the Nacho notary." : `Linked — found in your ${where}.` };
    }
    if (result.status === "unavailable") {
      return { ok: false, text: `Couldn't check right now. ${result.message}` };
    }
    const msg =
      result.reason === "keyname_not_found"
        ? `We found that account but it doesn't mention ${handle} yet. Did you save your changes?`
        : result.reason === "account_mismatch"
          ? `That proof points at ${result.found ?? "another account"}, not this one.`
          : result.reason === "not_found"
            ? "That account, post or file couldn't be found."
            : result.message;
    return { ok: false, text: msg };
  };
  const line = resultLine();

  const openPill = (
    <a href={method.openUrl ? method.openUrl({ handle, account: account.trim() }) : "#"} target="_blank" rel="noopener noreferrer" style={{ ...pillStyle, textDecoration: "none" }}>
      Open {platform.label}
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 4, flex: "none" }}><path d="M7 17L17 7M9 7h8v8" /></svg>
    </a>
  );
  const copyPill = (
    <button type="button" onClick={copy} style={pillStyle}>{copied ? "Copied" : "Copy"}</button>
  );

  const steps = method.steps(ctx);

  return (
    <div style={{ width: "100%", maxWidth: 560, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
      {/* Header */}
      <div>
        <button type="button" onClick={onCancel} style={backLinkStyle}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
          {handle}
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 4 }}>
          <span aria-hidden="true" style={{ flex: "none", width: 44, height: 44, borderRadius: 11, background: "#1C1917", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={meta.icon} size={24} />
          </span>
          <h1 style={{ margin: 0, fontSize: 28, lineHeight: "34px", fontWeight: 700, letterSpacing: "-0.025em", color: "#1C1917" }}>Verify {platform.label}</h1>
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 17, lineHeight: "24px", letterSpacing: "-0.01em", color: "#6E6E73" }}>
          Prove this account is yours and it shows as verified on {handle}.
        </p>
      </div>

      {/* Account */}
      <Field label={`${platform.label} ${platform.accountLabel.toLowerCase()}`}>
        <input
          style={inputStyle}
          value={account}
          onChange={(e) => { setAccount(e.target.value); setResult(null); }}
          placeholder={platform.accountPlaceholder}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={checking || verified}
        />
      </Field>

      {/* Method + steps group */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {platform.methods.length > 1 && (
          <div role="group" aria-label="How to prove it" style={{ display: "flex", width: "100%", boxSizing: "border-box", padding: 3, borderRadius: 12, background: "#E4E4E8" }}>
            {platform.methods.map((m) => {
              const on = m.id === methodId;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => { setMethodId(m.id); setResult(null); }}
                  style={{ flex: "1 1 0", height: 38, padding: "0 18px", border: 0, borderRadius: 9, background: on ? "#FFFFFF" : "transparent", boxShadow: on ? "0 1px 2px rgba(0,0,0,0.1)" : "none", color: "#1C1917", font: "inherit", fontSize: 15, fontWeight: on ? 600 : 500, cursor: "pointer", whiteSpace: "nowrap" }}
                >
                  {m.title}
                </button>
              );
            })}
          </div>
        )}

        <div style={{ background: "#FFFFFF", borderRadius: 16, overflow: "hidden" }}>
          {steps.map((s: ProveStep, i: number) => (
            <div key={i}>
              {i > 0 && <div aria-hidden="true" style={{ height: 1, marginLeft: 52, background: "#E5E5EA" }} />}
              <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: s.action ? 60 : 52, boxSizing: "border-box", padding: "10px 12px 10px 16px" }}>
                <span aria-hidden="true" style={{ flex: "none", width: 24, height: 24, borderRadius: "50%", background: "#EFEFF2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 600, color: "#1C1917" }}>{i + 1}</span>
                <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                  <span style={{ fontSize: 15, lineHeight: "22px", letterSpacing: "-0.005em", color: "#1C1917" }}>{s.text}</span>
                  {s.sub && <span style={{ fontSize: 13, lineHeight: "18px", color: "#6E6E73", wordBreak: "break-word" }}>{s.sub}</span>}
                </span>
                {s.action === "copy" && method.copyText && <span style={{ marginLeft: "auto", flex: "none" }}>{copyPill}</span>}
                {s.action === "open" && method.openUrl && <span style={{ marginLeft: "auto", flex: "none" }}>{openPill}</span>}
              </div>
            </div>
          ))}
        </div>

        {method.hint && <p style={{ margin: 0, padding: "0 4px", fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>{method.hint}</p>}
      </div>

      {/* Post / tweet link (X) */}
      {needsTweet && (
        <Field label="Post link">
          <input
            style={inputStyle}
            value={tweetUrl}
            onChange={(e) => { setTweetUrl(e.target.value); setResult(null); }}
            placeholder="https://x.com/you/status/…"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={checking || verified}
          />
        </Field>
      )}

      {/* Action */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        {verified ? (
          <button type="button" onClick={() => onDone(values, true)} style={primaryStyle}>Done — attach proof</button>
        ) : isTelegram ? (
          <button type="button" onClick={verifyTelegram} disabled={checking} style={{ ...primaryStyle, opacity: checking ? 0.7 : 1 }}>
            {tgWaiting ? "Waiting for Telegram…" : "Open the nacho bot"}
            {!tgWaiting && <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}><path d="M7 17L17 7M9 7h8v8" /></svg>}
          </button>
        ) : (
          <button type="button" onClick={check} disabled={checking} style={{ ...primaryStyle, opacity: checking ? 0.7 : 1 }}>
            {checking ? "Checking…" : "Check"}
          </button>
        )}

        {line ? (
          <p role="status" style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 13, lineHeight: "18px", fontWeight: 500, color: line.ok ? "#197A43" : "#B4540F" }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", flex: "none", background: line.ok ? "#1FA85A" : "#D9542B" }} />
            {line.text}
          </p>
        ) : tgWaiting ? (
          <p role="status" style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 13, lineHeight: "18px", fontWeight: 500, color: "#6E6E73" }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", flex: "none", background: "#E66C1A" }} />
            Waiting for you to press Start
          </p>
        ) : null}

        {!verified && (
          <button type="button" onClick={saveUnverified} disabled={checking} style={backLinkStyle}>
            Save without verifying
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ padding: "0 4px", fontSize: 13, lineHeight: "18px", fontWeight: 600, color: "#6E6E73" }}>{label}</span>
      {children}
    </label>
  );
}

const inputStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  height: 52,
  padding: "0 16px",
  border: 0,
  outline: 0,
  borderRadius: 12,
  background: "#FFFFFF",
  boxShadow: "inset 0 0 0 1px #D9D9DE",
  font: "inherit",
  fontSize: 17,
  fontWeight: 500,
  color: "#1C1917",
};

const pillStyle: CSSProperties = {
  height: 34,
  minWidth: 64,
  boxSizing: "border-box",
  padding: "0 16px",
  border: 0,
  borderRadius: 999,
  background: "#EFEFF2",
  color: "#1C1917",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  font: "inherit",
  fontSize: 15,
  fontWeight: 600,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const primaryStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  height: 50,
  padding: "0 26px",
  border: 0,
  borderRadius: 999,
  background: "#1C1917",
  color: "#FFFFFF",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  font: "inherit",
  fontSize: 17,
  fontWeight: 600,
  letterSpacing: "-0.01em",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const backLinkStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  minHeight: 44,
  marginLeft: -2,
  padding: 0,
  border: 0,
  background: "transparent",
  font: "inherit",
  fontSize: 15,
  fontWeight: 500,
  color: "#6E6E73",
  cursor: "pointer",
};
