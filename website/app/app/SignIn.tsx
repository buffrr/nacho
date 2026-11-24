"use client";

import { useState } from "react";
import {
  validateMnemonic,
  xprvFromMnemonic,
  xpubFromXprv,
  isValidPrivkeyHex,
  pubFromPrv,
  p2trScriptFromPub,
} from "@/lib/keys";
import { getSeedFromPasskey, isPasskeySupported, EmptyPasskeyError } from "@/lib/passkey";
import { discoverOwned, resolveScript } from "@/lib/fabric";
import CreateKeystore from "./CreateKeystore";
import type { WebSession } from "./types";

const HANDLE_RE = /^[a-z0-9._-]+@[a-z0-9._-]+$/;

// Web sign-in for existing handle owners. Three ways in:
//  - passkey (for keystores created with a passkey),
//  - seed phrase (the universal fallback — every app keystore has one),
//  - import a single handle's key (from the app's "show secret key"), to manage
//    just that handle without exposing the whole seed.
export default function SignIn({
  onSignedIn,
}: {
  onSignedIn: (s: WebSession) => void;
}) {
  const [mode, setMode] = useState<"choose" | "seed" | "key" | "create">("choose");
  const [busy, setBusy] = useState<null | "passkey" | "seed" | "key">(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [seedText, setSeedText] = useState("");
  const [keyHandle, setKeyHandle] = useState("");
  const [keyHex, setKeyHex] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const passkeys = isPasskeySupported();
  const working = busy !== null;

  // Shared seed tail: derive xpub, discover handles, finish the session.
  const finishSeed = async (
    xprv: string,
    mnemonic: string,
    source: "passkey" | "seed",
    credentialId?: string,
  ) => {
    setStatus("Finding your keynames…");
    const xpub = xpubFromXprv(xprv);
    const handles = await discoverOwned(xpub).catch(() => []);
    onSignedIn({ xprv, xpub, mnemonic, handles, source, credentialId });
  };

  const signInPasskey = async () => {
    setError("");
    setBusy("passkey");
    setStatus("Waiting for your passkey…");
    try {
      const pk = await getSeedFromPasskey();
      if (!pk) {
        setError("No nacho passkey was used. Try again, or use your seed phrase.");
        setBusy(null);
        setStatus("");
        return;
      }
      await finishSeed(pk.xprv, pk.mnemonic, "passkey", pk.credentialId);
    } catch (e) {
      if (e instanceof EmptyPasskeyError) {
        setError(
          "That passkey doesn't contain your seed — setting it up didn't finish. " +
            "Sign in with your seed phrase, remove that passkey from your password " +
            "manager, and try adding one again.",
        );
      } else {
        setError("Passkey sign-in failed. Try your seed phrase instead.");
      }
      setBusy(null);
      setStatus("");
    }
  };

  const signInSeed = async () => {
    setError("");
    const words = seedText.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length !== 12 || !validateMnemonic(words.join(" "))) {
      setError("That doesn't look like a valid 12-word seed phrase.");
      return;
    }
    setBusy("seed");
    const mnemonic = words.join(" ");
    try {
      await finishSeed(xprvFromMnemonic(mnemonic), mnemonic, "seed");
    } catch {
      setError("Couldn't sign in with that seed phrase.");
      setBusy(null);
      setStatus("");
    }
  };

  const signInKey = async () => {
    setError("");
    const handle = keyHandle.trim().toLowerCase();
    const key = keyHex.trim().toLowerCase();
    if (!HANDLE_RE.test(handle)) {
      setError("Enter the full keyname, e.g. alice@bitcoin.");
      return;
    }
    if (!isValidPrivkeyHex(key)) {
      setError("That doesn't look like a valid secret key (64 hex characters).");
      return;
    }
    setBusy("key");
    setStatus("Checking the key controls this keyname…");
    try {
      // The key must control the handle: its x-only pubkey → P2TR script must
      // match the handle's on-network controlling script (anchor-verified).
      const ourScript = p2trScriptFromPub(pubFromPrv(key)).toLowerCase();
      const onchain = await resolveScript(handle);
      if (!onchain) {
        setError("Couldn't find that keyname on the network. Check the keyname and try again.");
        setBusy(null);
        setStatus("");
        return;
      }
      if (onchain !== ourScript) {
        setError(`That key doesn't control ${handle}.`);
        setBusy(null);
        setStatus("");
        return;
      }
      onSignedIn({ handles: [{ handle, privkey: key }], source: "key" });
    } catch {
      setError("Couldn't verify the key right now. Try again.");
      setBusy(null);
      setStatus("");
    }
  };

  if (mode === "create") {
    return <CreateKeystore onCreated={onSignedIn} onBack={() => setMode("choose")} />;
  }

  return (
    <div className="mg-card">
      <h1 className="mg-title">Sign in</h1>
      <p className="mg-sub">View and edit the keynames you own.</p>

      {/* Passkey — shown on the chooser only */}
      {mode === "choose" && passkeys && (
        <>
          <button className="mg-btn mg-btn--primary" onClick={signInPasskey} disabled={working}>
            {busy === "passkey" ? (
              <span className="mg-spin" />
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="8" cy="10" r="4" />
                <path d="M10.85 12.15 19 20.3M18 17l2 2M15 20l2 2" />
              </svg>
            )}
            {busy === "passkey" ? status || "Signing in…" : "Sign in with a passkey"}
          </button>
          <div className="mg-or">or</div>
        </>
      )}

      {mode === "choose" && (
        <>
          <button className="mg-btn mg-btn--ghost" onClick={() => setMode("seed")} disabled={working}>
            Use a seed phrase
          </button>

          <div className="mg-or">new to nacho?</div>
          <button className="mg-btn mg-btn--accent" onClick={() => setMode("create")} disabled={working}>
            Create an account
          </button>

          <div style={{ textAlign: "center", marginTop: 14 }}>
            <button
              className="mg-link-btn"
              onClick={() => setShowAdvanced((v) => !v)}
              disabled={working}
              style={{ fontSize: 13.5 }}
            >
              Advanced {showAdvanced ? "▾" : "▸"}
            </button>
          </div>
          {showAdvanced && (
            <button className="mg-btn mg-btn--ghost" style={{ marginTop: 6 }} onClick={() => setMode("key")} disabled={working}>
              Import a handle key
            </button>
          )}
        </>
      )}

      {mode === "seed" && (
        <>
          <textarea
            className="mg-seed"
            placeholder="Enter your 12-word seed phrase, separated by spaces"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={working}
          />
          <div style={{ height: 12 }} />
          <button
            className="mg-btn mg-btn--primary"
            onClick={signInSeed}
            disabled={working || seedText.trim().length === 0}
          >
            {busy === "seed" ? <span className="mg-spin" /> : null}
            {busy === "seed" ? status || "Signing in…" : "Sign in"}
          </button>
          <div className="mg-or">or</div>
          <button className="mg-btn mg-btn--ghost" onClick={() => setMode("choose")} disabled={working}>
            Back
          </button>
        </>
      )}

      {mode === "key" && (
        <>
          <label className="mg-field">
            <span className="mg-field-label">Keyname</span>
            <input
              className="mg-input"
              value={keyHandle}
              onChange={(e) => setKeyHandle(e.target.value)}
              placeholder="alice@bitcoin"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={working}
            />
          </label>
          <label className="mg-field">
            <span className="mg-field-label">Secret key</span>
            <input
              className="mg-input"
              value={keyHex}
              onChange={(e) => setKeyHex(e.target.value)}
              placeholder="64-character hex key"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              type="password"
              disabled={working}
            />
          </label>
          <button
            className="mg-btn mg-btn--primary"
            onClick={signInKey}
            disabled={working || !keyHandle.trim() || !keyHex.trim()}
          >
            {busy === "key" ? <span className="mg-spin" /> : null}
            {busy === "key" ? status || "Checking…" : "Import keyname"}
          </button>
          <div className="mg-or">or</div>
          <button className="mg-btn mg-btn--ghost" onClick={() => setMode("choose")} disabled={working}>
            Back
          </button>
        </>
      )}

      {error && <p className="mg-err">{error}</p>}

      <p className="mg-note">
        {mode === "key"
          ? "Get a keyname's key from the nacho app → the keyname → Show secret key. It controls only that one keyname."
          : "Your keys stay in this browser. Nothing is uploaded, and we never see your seed phrase."}
      </p>
    </div>
  );
}
