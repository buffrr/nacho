"use client";

import { useState, type CSSProperties } from "react";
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
    label?: string | null,
  ) => {
    setStatus("Finding your keynames…");
    const xpub = xpubFromXprv(xprv);
    const handles = await discoverOwned(xpub).catch(() => []);
    // Remember this account's label (not a secret) so "Create a new account" can
    // warn before making a second, empty one. Survives sign-out.
    try {
      if (label && typeof localStorage !== "undefined")
        localStorage.setItem("nacho:lastAccountLabel", label);
    } catch {
      /* storage unavailable (private mode) — skip */
    }
    onSignedIn({ xprv, xpub, mnemonic, handles, source, credentialId, label });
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
      await finishSeed(pk.xprv, pk.mnemonic, "passkey", pk.credentialId, pk.label);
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
    // If this device already made an account, warn before creating a second,
    // empty one (mirrors the app's in-app confirmation).
    let last: string | null = null;
    try {
      last = typeof localStorage !== "undefined" ? localStorage.getItem("nacho:lastAccountLabel") : null;
    } catch {
      last = null;
    }
    if (
      last &&
      !window.confirm(
        `You already have an account on this device (${last}).\n\n` +
          "A new account will not contain your existing keynames. Create another account?",
      )
    ) {
      return;
    }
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
      await finishSeed(pk.xprv, pk.mnemonic, "passkey", pk.credentialId, pk.label);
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
    : screen === "signup" ? "You need one to own a keyname. No password, no email."
    // Buying/claiming (arrived from a get-a-keyname CTA) → say so right here,
    // rather than in a separate banner above the card.
    : purpose === "signup" ? "Sign in to finish getting your keyname."
    : "View and edit the keynames you own.";

  // Board styles: the content sits on the page (no outer card), max-width 420.
  const primaryBtn = (): CSSProperties => ({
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
    lineHeight: "24px",
    fontWeight: 600,
    letterSpacing: "-0.01em",
    cursor: "pointer",
    opacity: working ? 0.6 : 1,
  });
  const boardInput: CSSProperties = {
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
  const backLink = (
    <button
      type="button"
      className="mg-link-btn"
      onClick={() => { setMode("choose"); setError(""); }}
      disabled={working}
      style={{ display: "inline-flex", alignItems: "center", gap: 4, alignSelf: "flex-start", color: "var(--muted)", fontWeight: 500 }}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
      Back
    </button>
  );

  const otherRow = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} disabled={working} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 52, width: "100%", boxSizing: "border-box", padding: "8px 16px", border: 0, background: "transparent", color: "#1C1917", font: "inherit", textAlign: "left", cursor: "pointer" }}>
      <span style={{ fontSize: 15, fontWeight: 500, letterSpacing: "-0.005em" }}>{label}</span>
      <span style={{ marginLeft: "auto", color: "#6E6E73", display: "flex" }}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
      </span>
    </button>
  );

  return (
    <div style={{ width: "100%", maxWidth: 420, margin: "0 auto", display: "flex", flexDirection: "column", gap: 28 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 34, lineHeight: "40px", fontWeight: 700, letterSpacing: "-0.03em", color: "#1C1917" }}>{title}</h1>
        <p style={{ margin: "8px 0 0", fontSize: 17, lineHeight: "24px", color: "#6E6E73" }}>{sub}</p>
      </div>

      {/* ── Choose: passkey + other ways ────────────────────────────── */}
      {mode === "choose" && (
        <>
          {screen === "signin" ? (
            passkeys && (
              <button type="button" style={primaryBtn()} onClick={signInPasskey} disabled={working}>
                {busy === "passkey" ? <span className="mg-spin" /> : keyGlyph}
                {busy === "passkey" ? status || "Signing in…" : "Sign in with a passkey"}
              </button>
            )
          ) : passkeys ? (
            <div>
              <button type="button" style={primaryBtn()} onClick={createPasskeyAccount} disabled={working}>
                {busy === "create" ? <span className="mg-spin" /> : keyGlyph}
                {busy === "create" ? status || "Setting up…" : "Create account with a passkey"}
              </button>
              <p style={{ margin: "10px 2px 0", fontSize: 13, lineHeight: "18px", textAlign: "center", color: "#6E6E73" }}>
                Face ID, Touch ID, or your password manager. Nothing to write down.
              </p>
            </div>
          ) : (
            <button type="button" style={primaryBtn()} onClick={() => setMode("create")} disabled={working}>
              Create an account
            </button>
          )}

          <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ minHeight: 28, padding: "0 4px", display: "flex", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: 15, lineHeight: "22px", fontWeight: 600, letterSpacing: "-0.005em", color: "#1C1917" }}>Other ways to sign in</h3>
            </div>
            <div style={{ background: "#FFFFFF", borderRadius: 16, overflow: "hidden" }}>
              {screen === "signup"
                ? otherRow("Use a recovery phrase", () => setMode("create"))
                : otherRow("Use your seed phrase", () => { setMode("seed"); setError(""); })}
              <div aria-hidden="true" style={{ height: 1, marginLeft: 16, background: "#E5E5EA" }} />
              {otherRow("Import a key", () => { setMode("key"); setError(""); })}
            </div>
            {error && <p className="mg-err" style={{ margin: "0 4px" }}>{error}</p>}
            <p style={{ margin: 0, padding: "0 4px", fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>
              Your keys stay in this browser. Nothing is uploaded, and we never see your recovery phrase.
            </p>
          </section>

          <p style={{ margin: 0, display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0 2px", fontSize: 15, lineHeight: "22px", color: "#6E6E73" }}>
            {screen === "signup" ? "Already have an account?" : "New here?"}
            <button
              type="button"
              className="mg-link-btn"
              onClick={() => { setScreen(screen === "signup" ? "signin" : "signup"); setError(""); }}
              disabled={working}
              style={{ padding: "0 6px", fontSize: 15, fontWeight: 600, color: "var(--ink)" }}
            >
              {screen === "signup" ? "Sign in" : "Get a keyname"}
            </button>
          </p>
        </>
      )}

      {/* ── Seed phrase ─────────────────────────────────────────────── */}
      {mode === "seed" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {backLink}
          <textarea
            placeholder="Enter your 12-word recovery phrase, separated by spaces"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={working}
            style={{ ...boardInput, height: 104, padding: "14px 16px", resize: "vertical", lineHeight: "24px" }}
          />
          <button type="button" style={primaryBtn()} onClick={signInSeed} disabled={working || seedText.trim().length === 0}>
            {busy === "seed" ? <span className="mg-spin" /> : null}
            {busy === "seed" ? status || "Signing in…" : "Sign in"}
          </button>
          {error && <p className="mg-err" style={{ margin: 0 }}>{error}</p>}
        </div>
      )}

      {/* ── Import a key ────────────────────────────────────────────── */}
      {mode === "key" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {backLink}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label htmlFor="si-keyname" style={{ padding: "0 4px", fontSize: 13, lineHeight: "18px", fontWeight: 600, color: "#6E6E73" }}>Keyname</label>
            <input id="si-keyname" value={keyHandle} onChange={(e) => setKeyHandle(e.target.value)} placeholder="alice@bitcoin" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={working} style={boardInput} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label htmlFor="si-key" style={{ padding: "0 4px", fontSize: 13, lineHeight: "18px", fontWeight: 600, color: "#6E6E73" }}>Secret key</label>
            <input id="si-key" value={keyHex} onChange={(e) => setKeyHex(e.target.value)} placeholder="64-character hex key" type="password" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={working} style={boardInput} />
          </div>
          <button type="button" style={primaryBtn()} onClick={signInKey} disabled={working || !keyHandle.trim() || !keyHex.trim()}>
            {busy === "key" ? <span className="mg-spin" /> : null}
            {busy === "key" ? status || "Checking…" : "Import keyname"}
          </button>
          {error && <p className="mg-err" style={{ margin: 0 }}>{error}</p>}
          <p style={{ margin: 0, padding: "0 4px", fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>
            Get a keyname&apos;s key from the nacho app → the keyname → Show secret key. It controls only that one keyname.
          </p>
        </div>
      )}
    </div>
  );
}
