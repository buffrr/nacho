"use client";

import { useMemo, useState } from "react";
import { generateMnemonic, xprvFromMnemonic, xpubFromXprv } from "@/lib/keys";
import type { WebSession } from "./types";

// Create a brand-new keystore on the web: generate a 12-word recovery phrase,
// have the user back it up (and confirm one word), then start a signed-in
// session with no handles yet. The phrase is generated locally and never leaves
// the browser — it's the ONLY backup, so the UI makes the user save it.
export default function CreateKeystore({
  onCreated,
  onBack,
}: {
  onCreated: (s: WebSession) => void;
  onBack: () => void;
}) {
  const mnemonic = useMemo(() => generateMnemonic(), []);
  const words = useMemo(() => mnemonic.split(" "), [mnemonic]);
  // A random word to confirm the user actually wrote the phrase down.
  const checkIndex = useMemo(() => Math.floor(Math.random() * words.length), [words.length]);

  const [step, setStep] = useState<"show" | "verify">("show");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [guess, setGuess] = useState("");
  const [error, setError] = useState("");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(mnemonic);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked — the words are on screen */
    }
  };

  const finish = () => {
    if (guess.trim().toLowerCase() !== words[checkIndex]) {
      setError(`That's not word ${checkIndex + 1}. Check your backup and try again.`);
      return;
    }
    const xprv = xprvFromMnemonic(mnemonic);
    onCreated({ xprv, xpub: xpubFromXprv(xprv), mnemonic, handles: [], source: "seed" });
  };

  if (step === "verify") {
    return (
      <div className="mg-card">
        <h1 className="mg-title">Confirm your backup</h1>
        <p className="mg-sub">Enter word #{checkIndex + 1} from the recovery phrase you just saved.</p>
        <label className="mg-field" style={{ marginBottom: 0 }}>
          <span className="mg-field-label">Word #{checkIndex + 1}</span>
          <input
            className="mg-input"
            value={guess}
            onChange={(e) => { setGuess(e.target.value); setError(""); }}
            placeholder={`word ${checkIndex + 1}`}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
          />
        </label>
        {error && <p className="mg-err">{error}</p>}
        <button className="mg-btn mg-btn--primary" style={{ marginTop: 14 }} onClick={finish} disabled={!guess.trim()}>
          Create my account
        </button>
        <div className="mg-or">or</div>
        <button className="mg-btn mg-btn--ghost" onClick={() => { setStep("show"); setError(""); }}>
          Back to the phrase
        </button>
      </div>
    );
  }

  return (
    <div className="mg-card">
      <h1 className="mg-title">Your recovery phrase</h1>
      <p className="mg-sub">
        These 12 words <b>are</b> your account. Write them down and keep them private —
        anyone with them controls your keynames, and nacho can&apos;t recover them for you.
      </p>

      <div
        style={{
          display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8,
          background: "var(--bg)", border: 0, borderRadius: 18, padding: "16px 18px",
        }}
      >
        {words.map((w, i) => (
          <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 15 }}>
            <span style={{ width: 20, textAlign: "right", color: "#9a9aa4", fontVariantNumeric: "tabular-nums" }}>{i + 1}</span>
            <span style={{ fontWeight: 600, color: "#1c1917" }}>{w}</span>
          </div>
        ))}
      </div>

      <button className="mg-btn mg-btn--white mg-btn--sm" style={{ marginTop: 12 }} onClick={copy}>
        {copied ? "Copied ✓" : "Copy phrase"}
      </button>

      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 16, fontSize: 14.5, color: "#3a3a3c", cursor: "pointer" }}>
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18, flex: "0 0 18px" }} />
        <span>I&apos;ve written down my recovery phrase and understand it&apos;s the only way to restore my account.</span>
      </label>

      <button className="mg-btn mg-btn--primary" style={{ marginTop: 16 }} disabled={!saved} onClick={() => setStep("verify")}>
        Continue
      </button>
      <div className="mg-or">or</div>
      <button className="mg-btn mg-btn--ghost" onClick={onBack}>Back</button>
    </div>
  );
}
