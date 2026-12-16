"use client";

import { useEffect, useRef, useState } from "react";
import { recordMeta, glyphBackground } from "@/lib/records";
import { Icon } from "@/lib/icons";
import { provePlatform } from "@/lib/prove/platforms";
import { proveCheck } from "@/lib/prove/check";
import { createTelegramChallenge, pollTelegramChallenge } from "@/lib/prove/telegram";
import type { ProofResult } from "@/lib/prove/types";

// Guided "prove you own this account" sheet (web port of the app's ProveRecord).
// Enter the account, do the platform's back-link step, tap Check — which runs
// libveritas' account→handle verification on the server (/api/prove-check). On
// success we return the proof-augmented SIP-7 values so the record publishes
// already provable.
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
      <div className="mg-card">
        <p className="mg-sub" style={{ margin: 0 }}>
          This platform can&apos;t be verified yet.
        </p>
        <button className="mg-btn mg-btn--ghost" style={{ marginTop: 14 }} onClick={onCancel}>
          Back
        </button>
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

  const resultLine = () => {
    if (!result) return null;
    if (result.status === "verified") {
      const where = result.source.replace(/_/g, " ");
      return {
        cls: "mg-ok-note",
        text: result.via === "notary" ? "Verified by the Nacho notary." : `Linked — found in your ${where}.`,
      };
    }
    if (result.status === "unavailable") {
      return { cls: "mg-err", text: `Couldn't check right now. ${result.message}` };
    }
    const msg =
      result.reason === "keyname_not_found"
        ? `We found that account but it doesn't mention ${handle} yet. Did you save your changes?`
        : result.reason === "account_mismatch"
          ? `That proof points at ${result.found ?? "another account"}, not this one.`
          : result.reason === "not_found"
            ? "That account, post or file couldn't be found."
            : result.message;
    return { cls: "mg-err", text: msg };
  };
  const line = resultLine();

  return (
    <>
      <header className="mg-head">
        <button className="mg-link-btn" onClick={onCancel}>
          ‹ Back
        </button>
        <div className="mg-row-handle" style={{ fontSize: 16 }}>
          Verify {platform.label}
        </div>
      </header>

      <div className="mg-prove-hero">
        <span className="mg-glyph" style={{ width: 40, height: 40, background: glyphBackground(meta) }} aria-hidden="true">
          <Icon name={meta.icon} size={21} />
        </span>
        <div>
          <div className="mg-rec-label" style={{ fontSize: 15 }}>
            Prove you own this {platform.label} account
          </div>
          <div className="mg-rec-desc">Others will see this account verified on {handle}.</div>
        </div>
      </div>

      {/* Account */}
      <label className="mg-field">
        <span className="mg-field-label">{platform.accountLabel}</span>
        <input
          className="mg-input"
          value={account}
          onChange={(e) => {
            setAccount(e.target.value);
            setResult(null);
          }}
          placeholder={platform.accountPlaceholder}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={checking || verified}
        />
      </label>

      {/* Method picker */}
      {platform.methods.length > 1 && (
        <div className="mg-method-tabs">
          {platform.methods.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mg-method-tab${m.id === methodId ? " on" : ""}`}
              onClick={() => {
                setMethodId(m.id);
                setResult(null);
              }}
            >
              {m.title}
            </button>
          ))}
        </div>
      )}

      {/* Steps — numbered circles in a flat card (per the Verify board) */}
      <div className="mg-steps-card">
        {method.steps(ctx).map((s, i) => (
          <div key={i} className="mg-step">
            <span className="mg-step-num">{i + 1}</span>
            <span className="mg-step-text">{s}</span>
          </div>
        ))}
      </div>
      {method.copyText && (
        <button className="mg-copy" onClick={copy} type="button">
          <code>{method.copyText(ctx)}</code>
          <span className="mg-copy-label">{copied ? "Copied" : method.copyLabel ?? "Copy"}</span>
        </button>
      )}
      {method.openUrl && (
        <a
          className="mg-btn mg-btn--ghost"
          href={method.openUrl({ handle, account: account.trim() })}
          target="_blank"
          rel="noopener noreferrer"
        >
          {method.openLabel ?? "Open"} ↗
        </a>
      )}

      {/* Tweet link (X) */}
      {needsTweet && (
        <label className="mg-field">
          <span className="mg-field-label">Tweet link</span>
          <input
            className="mg-input"
            value={tweetUrl}
            onChange={(e) => {
              setTweetUrl(e.target.value);
              setResult(null);
            }}
            placeholder="https://x.com/you/status/…"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={checking || verified}
          />
        </label>
      )}

      {line && <p className={line.cls}>{line.text}</p>}
      {tgWaiting && !line && (
        <p className="mg-sub" style={{ margin: "4px 0 0" }}>
          Confirm in the Nacho bot, then come back — we&apos;ll detect it automatically.
        </p>
      )}

      <div style={{ height: 12 }} />

      {verified ? (
        <button className="mg-btn mg-btn--primary" onClick={() => onDone(values, true)}>
          Done — attach proof
        </button>
      ) : (
        <>
          {isTelegram ? (
            <button className="mg-btn mg-btn--primary" onClick={verifyTelegram} disabled={checking}>
              {tgWaiting ? <span className="mg-spin" /> : null}
              {tgWaiting ? "Waiting for Telegram…" : "Open Nacho bot & verify"}
            </button>
          ) : (
            <button className="mg-btn mg-btn--primary" onClick={check} disabled={checking}>
              {checking ? <span className="mg-spin" /> : null}
              {checking ? "Checking…" : "Check"}
            </button>
          )}
          <button type="button" className="mg-link-btn" style={{ display: "block", margin: "14px auto 0", color: "var(--muted)", fontWeight: 500 }} onClick={saveUnverified} disabled={checking}>
            Save without verifying
          </button>
        </>
      )}
    </>
  );
}
