"use client";

import { useState } from "react";
import { claimCode } from "@/lib/atbitcoinClient";
import { nextScriptPubkey, nextDerivedPath } from "@/lib/keys";
import type { WebSession } from "./types";

// Redeem a claim code (from a web/app purchase) and bind the handle to the next
// key in this keystore. Web port of the app's Redeem.tsx.
export default function RedeemView({
  session,
  onSessionChange,
  onBack,
}: {
  session: WebSession;
  onSessionChange: (s: WebSession) => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");

  const redeem = async () => {
    const c = code.trim();
    setError("");
    if (!c) return setError("Enter your redeem code.");
    if (!session.xpub) return setError("Sign in with your seed phrase to get a keyname.");

    setBusy(true);
    const path = nextDerivedPath(session.handles);
    const script = nextScriptPubkey(session.xpub, session.handles);
    const res = await claimCode(c, script);
    setBusy(false);

    if (res.ok) {
      if (!session.handles.some((h) => h.handle === res.handle)) {
        onSessionChange({ ...session, handles: [...session.handles, { handle: res.handle, path }] });
      }
      setDone(res.handle);
      return;
    }
    setError(
      res.status === 402
        ? "Payment hasn’t settled yet — wait a few seconds and try again."
        : res.status === 409
          ? "This code has already been redeemed."
          : res.error,
    );
  };

  if (done) {
    return (
      <>
        <header className="mg-head">
          <button className="mg-link-btn" onClick={onBack}>
            ‹ Keynames
          </button>
          <div className="mg-row-handle" style={{ fontSize: 16 }}>
            Redeem a code
          </div>
        </header>
        <div className="mg-card">
          <h1 className="mg-title" style={{ fontSize: 20 }}>
            {done} is yours
          </h1>
          <p className="mg-sub" style={{ marginBottom: 0 }}>
            It’s bound to a new key in this keystore and now appears in your
            keynames. Open it to add records and verify your accounts.
          </p>
        </div>
        <button className="mg-btn mg-btn--primary" style={{ marginTop: 16 }} onClick={onBack}>
          Done
        </button>
      </>
    );
  }

  return (
    <>
      <header className="mg-head">
        <button className="mg-link-btn" onClick={onBack}>
          ‹ Keynames
        </button>
        <div className="mg-row-handle" style={{ fontSize: 16 }}>
          Redeem a code
        </div>
      </header>

      <div className="mg-card">
        <label className="mg-field" style={{ marginBottom: 0 }}>
          <span className="mg-field-label">Redeem code</span>
          <input
            className="mg-input"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError("");
            }}
            placeholder="ABCD-EFGH-JKMN"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            disabled={busy}
          />
        </label>
      </div>

      {error && <p className="mg-err">{error}</p>}

      <button
        className="mg-btn mg-btn--primary"
        style={{ marginTop: 16 }}
        onClick={redeem}
        disabled={busy || code.trim().length === 0}
      >
        {busy ? <span className="mg-spin" /> : null}
        {busy ? "Redeeming…" : "Redeem"}
      </button>

      <p className="mg-note">
        Your redeem code came from a purchase on atbitcoin (web) or from the app.
        Redeeming binds that keyname to a new key here.
      </p>
    </>
  );
}
