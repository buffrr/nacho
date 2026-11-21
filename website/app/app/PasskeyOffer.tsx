"use client";

import { useEffect, useState } from "react";
import { isPlatformAuthenticatorAvailable, migrateSeedToPasskey } from "@/lib/passkey";
import { getOfferState, setOfferState, offerDismissedOrDone } from "./passkeyOfferStore";
import type { WebSession } from "./types";

// Offer a seed-phrase user the option to add a passkey — storing their existing
// seed in the passkey's largeBlob, so they keep the SAME handles but can sign in
// with Face ID / Touch ID / a security key instead of typing 12 words.
//
// Two shapes:
//  - variant="nudge"  — a dismissible card on the dashboard. Shown at most until
//    dismissed/migrated/unsupported, and only when a platform authenticator
//    exists (we don't nag people who can't use it).
//  - variant="setting" — a permanent row in Account, so someone who dismissed
//    the nudge can still set it up later.
export default function PasskeyOffer({
  session,
  onSessionChange,
  variant,
}: {
  session: WebSession;
  onSessionChange: (s: WebSession) => void;
  variant: "nudge" | "setting";
}) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Only seed-phrase sessions with the mnemonic in memory can migrate.
  const eligible = session.source === "seed" && !!session.mnemonic;

  useEffect(() => {
    let active = true;
    if (!eligible) {
      setShow(false);
      return;
    }
    // The permanent setting shows for any eligible session (unless already
    // migrated); the nudge additionally respects prior dismissal and requires a
    // platform authenticator.
    if (variant === "setting") {
      setShow(getOfferState() !== "done");
      return;
    }
    if (offerDismissedOrDone()) {
      setShow(false);
      return;
    }
    isPlatformAuthenticatorAvailable().then((ok) => {
      if (active) setShow(ok);
    });
    return () => {
      active = false;
    };
  }, [eligible, variant]);

  if (!eligible || !show) return null;

  const migrate = async () => {
    if (!session.mnemonic) return;
    setBusy(true);
    setMsg(null);
    const res = await migrateSeedToPasskey(session.mnemonic);
    setBusy(false);
    if (res.ok) {
      setOfferState("done");
      onSessionChange({ ...session, source: "passkey", credentialId: res.seed.credentialId });
      setMsg({ ok: true, text: "Passkey added. You can now sign in with it on this device." });
      if (variant === "nudge") setTimeout(() => setShow(false), 2500);
      return;
    }
    if (res.reason === "unsupported") {
      setOfferState("unsupported");
      setMsg({
        ok: false,
        text: "This device's passkey provider can't store your seed. Keep using your recovery phrase.",
      });
      if (variant === "nudge") setTimeout(() => setShow(false), 3500);
    } else if (res.reason === "no-write") {
      // A passkey was created but the seed didn't get written into it — it's
      // empty and unusable. Tell the user to remove it, and stop offering
      // (their provider's largeBlob support is incomplete).
      setOfferState("unsupported");
      setMsg({
        ok: false,
        text: res.cleaned
          ? "Your passkey provider can't store the seed, so a passkey won't work here — we've asked it to remove the one just created. Keep using your recovery phrase."
          : "Your passkey was created but can't store the seed, so it won't work for sign-in. Remove the new nacho passkey from your password manager and keep using your recovery phrase.",
      });
      if (variant === "nudge") setTimeout(() => setShow(false), 7000);
    } else if (res.reason === "cancelled") {
      setMsg({ ok: false, text: "Cancelled — no passkey was added." });
    } else {
      setMsg({
        ok: false,
        text: `Couldn't set up the passkey${res.detail ? ` (${res.detail})` : ""}. Try again.`,
      });
    }
  };

  const dismiss = () => {
    setOfferState("dismissed");
    setShow(false);
  };

  const KeyIcon = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="10" r="4" />
      <path d="M10.85 12.15 19 20.3M18 17l2 2M15 20l2 2" />
    </svg>
  );

  if (variant === "setting") {
    return (
      <div className="mg-card">
        <p className="mg-sub" style={{ margin: "0 0 14px" }}>
          Add a passkey to sign in with Face ID, Touch ID or a security key instead
          of your recovery phrase. It stores your existing seed — your handles stay
          the same. Keep your recovery phrase as the ultimate backup.
        </p>
        <button className="mg-btn mg-btn--primary" onClick={migrate} disabled={busy}>
          {busy ? <span className="mg-spin" /> : KeyIcon}
          {busy ? "Setting up…" : "Add a passkey"}
        </button>
        {msg && <p className={msg.ok ? "mg-ok-note" : "mg-err"}>{msg.text}</p>}
      </div>
    );
  }

  // variant === "nudge"
  return (
    <div className="mg-nudge mg-nudge--passkey">
      <div className="mg-nudge-icon" aria-hidden="true">{KeyIcon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="mg-nudge-title">Use a passkey to sign in</p>
        <p className="mg-nudge-body">
          Skip typing your recovery phrase — store it in a passkey and sign in with
          Face ID or Touch ID. Your handles stay the same.
        </p>
        {msg && (
          <p className={msg.ok ? "mg-ok-note" : "mg-err"} style={{ margin: "8px 0 0" }}>
            {msg.text}
          </p>
        )}
        {!msg?.ok && (
          <div className="mg-nudge-actions">
            <button className="mg-btn mg-btn--primary mg-btn--sm" onClick={migrate} disabled={busy}>
              {busy ? <span className="mg-spin" /> : null}
              {busy ? "Setting up…" : "Add a passkey"}
            </button>
            <button className="mg-btn mg-btn--ghost mg-btn--sm" onClick={dismiss} disabled={busy}>
              Not now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

