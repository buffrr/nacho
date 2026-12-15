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
import { createSeedPasskey, getSeedFromPasskey, isPasskeySupported, EmptyPasskeyError } from "@/lib/passkey";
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
  purpose = "signin",
}: {
  onSignedIn: (s: WebSession) => void;
  // "signup" (arrived to get a keyname) leads with passkey account creation;
  // "signin" (returning) leads with sign-in. Both paths are always available.
  purpose?: "signin" | "signup";
}) {
  const [mode, setMode] = useState<"choose" | "seed" | "key" | "create">("choose");
  // Which of the two separated screens the chooser shows. Starts from how the
  // user arrived (signup vs signin) and flips via the footer link — the two are
  // never mixed on one screen.
  const [screen, setScreen] = useState<"signup" | "signin">(purpose === "signup" ? "signup" : "signin");
  const [busy, setBusy] = useState<null | "passkey" | "create" | "seed" | "key">(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [seedText, setSeedText] = useState("");
  const [keyHandle, setKeyHandle] = useState("");
  const [keyHex, setKeyHex] = useState("");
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

  // Create a brand-new account the easy way: register a passkey and derive the
  // seed from it. The passkey lives in the OS / password manager (and syncs), so
  // there's nothing for the user to write down — the mainstream path. If the
  // device can't do passkeys, or the user cancels, point them at the recovery-
  // phrase flow instead.
  const createPasskeyAccount = async () => {
    setError("");
    setBusy("create");
    setStatus("Setting up your passkey…");
    try {
      const pk = await createSeedPasskey();
      if (!pk) {
        setBusy(null);
        setStatus("");
        setError("Couldn't set up a passkey on this device. You can create an account with a recovery phrase instead.");
        return;
      }
      await finishSeed(pk.xprv, pk.mnemonic, "passkey", pk.credentialId);
    } catch {
      setBusy(null);
      setStatus("");
      setError("Passkey setup didn't finish. You can use a recovery phrase instead.");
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

  // The key glyph on the two passkey buttons.
  const keyGlyph = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l8.5-8.5M16 7l3 3" />
    </svg>
  );

  const title =
    mode === "key" ? "Import a keyname"
    : mode === "seed" ? "Sign in"
    : screen === "signup" ? "Create your account"
    : "Sign in";
  const sub =
    mode === "key" ? "Paste a keyname's secret key to manage just that one."
    : mode === "seed" ? "Enter the 12-word recovery phrase for your account."
    : screen === "signup" ? "You need one to buy a keyname. No password, no email."
    // Buying/claiming (arrived from a get-a-keyname CTA) → say so right here,
    // rather than in a separate banner above the card.
    : purpose === "signup" ? "Sign in to finish getting your keyname."
    : "View and edit the keynames you own.";

  return (
    <>
      <div className="mg-card">
        <h1 className="mg-title">{title}</h1>
        <p className="mg-sub">{sub}</p>

        {/* ── Create your account ─────────────────────────────────────── */}
        {mode === "choose" && screen === "signup" && (
          passkeys ? (
            <>
              <button className="mg-btn mg-btn--accent" onClick={createPasskeyAccount} disabled={working}>
                {busy === "create" ? <span className="mg-spin" /> : keyGlyph}
                {busy === "create" ? status || "Setting up…" : "Create account with a passkey"}
              </button>
              <p className="mg-sub" style={{ margin: "10px 2px 0", textAlign: "center" }}>
                Face ID, Touch ID, or your password manager. Nothing to write down.
              </p>
              <div className="mg-or">or</div>
              <button className="mg-btn mg-btn--white" style={{ boxShadow: "inset 0 0 0 1px #e0d4bf" }} onClick={() => setMode("create")} disabled={working}>
                Use a recovery phrase instead
              </button>
            </>
          ) : (
            <button className="mg-btn mg-btn--accent" onClick={() => setMode("create")} disabled={working}>
              Create an account
            </button>
          )
        )}

        {/* ── Sign in ─────────────────────────────────────────────────── */}
        {mode === "choose" && screen === "signin" && (
          <>
            {passkeys && (
              <>
                <button className="mg-btn mg-btn--primary" onClick={signInPasskey} disabled={working}>
                  {busy === "passkey" ? <span className="mg-spin" /> : keyGlyph}
                  {busy === "passkey" ? status || "Signing in…" : "Sign in with a passkey"}
                </button>
                <div className="mg-or">or</div>
              </>
            )}
            <button className="mg-btn mg-btn--white" style={{ boxShadow: "inset 0 0 0 1px #e0d4bf" }} onClick={() => setMode("seed")} disabled={working}>
              Use a recovery phrase
            </button>
          </>
        )}

      {mode === "seed" && (
        <>
          <textarea
            className="mg-seed"
            placeholder="Enter your 12-word recovery phrase, separated by spaces"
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
            : "Your keys stay in this browser. Nothing is uploaded, and we never see your recovery phrase."}
        </p>
      </div>

      {/* The other path + Advanced live BELOW the card, so sign-up and sign-in
          stay fully separate screens — you switch between them here. */}
      {mode === "choose" && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "4px 16px", padding: "16px 12px 0" }}>
          <span style={{ fontSize: 14, color: "var(--muted)" }}>
            {screen === "signup" ? "Already have an account? " : "New to nacho? "}
            <button
              className="mg-link-btn"
              onClick={() => { setScreen(screen === "signup" ? "signin" : "signup"); setError(""); }}
              disabled={working}
              style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)", textDecoration: "underline", textUnderlineOffset: 3, padding: "7px 2px" }}
            >
              {screen === "signup" ? "Sign in" : "Create an account"}
            </button>
          </span>
          <button
            className="mg-link-btn"
            onClick={() => setMode("key")}
            disabled={working}
            style={{ fontSize: 14, textDecoration: "underline", textUnderlineOffset: 3 }}
          >
            Advanced
          </button>
        </div>
      )}
    </>
  );
}
