"use client";

import { useRef, useState } from "react";
import { buildManifest, downloadManifest, applyManifest } from "./backup";
import PasskeyOffer from "./PasskeyOffer";
import type { WebSession } from "./types";

// Account & recovery. The recovery phrase lives here (not on the dashboard), as
// a deliberate, out-of-the-way place — a passkey is only as durable as the
// provider account behind it, so the 12 words remain the real backup.
export default function AccountView({
  session,
  onBack,
  onSignOut,
  onSessionChange,
}: {
  session: WebSession;
  onBack: () => void;
  onSignOut: () => void;
  onSessionChange: (s: WebSession) => void;
}) {
  const [showPhrase, setShowPhrase] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportBackup = async () => {
    setBackupMsg(null);
    setExporting(true);
    try {
      downloadManifest(await buildManifest(session));
      setBackupMsg({ ok: true, text: "Keystore exported (no secrets — keep your recovery phrase separately)." });
    } catch {
      setBackupMsg({ ok: false, text: "Couldn't build the backup. Try again." });
    } finally {
      setExporting(false);
    }
  };

  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBackupMsg(null);
    try {
      const text = await file.text();
      const res = applyManifest(text, session);
      if ("error" in res) {
        setBackupMsg({ ok: false, text: res.error });
        return;
      }
      onSessionChange(res.session);
      setBackupMsg({
        ok: true,
        text: res.added > 0 ? `Imported ${res.added} keyname${res.added === 1 ? "" : "s"} and their certificates.` : "Certificates imported; no new keynames.",
      });
    } catch {
      setBackupMsg({ ok: false, text: "Couldn't read that file." });
    }
  };

  const copy = async () => {
    if (!session.mnemonic) return;
    try {
      await navigator.clipboard.writeText(session.mnemonic);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const method =
    session.source === "passkey"
      ? "You signed in with a passkey."
      : session.source === "key"
        ? "You imported a keyname key — this session manages only that keyname."
        : "You signed in with your seed phrase.";

  return (
    <>
      <header className="mg-head">
        <button className="mg-link-btn" onClick={onBack}>
          ‹ Keynames
        </button>
        <div className="mg-row-handle" style={{ fontSize: 16 }}>
          Account
        </div>
      </header>

      {/* Recovery phrase */}
      {session.mnemonic ? (
        <section className="mg-rec-sec">
          <p className="mg-section-label">Recovery phrase</p>
          <div className="mg-card">
            <p className="mg-sub" style={{ marginTop: 0 }}>
              These 12 words restore your keynames anywhere — even if you lose your
              passkey or this device. Write them down and keep them private. Anyone
              who has them controls your keynames.
            </p>
            {showPhrase ? (
              <>
                <div className="mg-phrase">
                  {session.mnemonic.split(/\s+/).map((w, i) => (
                    <span className="mg-phrase-word" key={i}>
                      <span className="mg-phrase-n">{i + 1}</span>
                      {w}
                    </span>
                  ))}
                </div>
                <div className="mg-phrase-actions">
                  <button className="mg-btn mg-btn--ghost" onClick={copy}>
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    className="mg-btn mg-btn--ghost"
                    onClick={() => setShowPhrase(false)}
                  >
                    Hide
                  </button>
                </div>
              </>
            ) : (
              <button
                className="mg-btn mg-btn--primary"
                onClick={() => setShowPhrase(true)}
              >
                Reveal recovery phrase
              </button>
            )}
          </div>
        </section>
      ) : null}

      {/* Sign-in method */}
      <section className="mg-rec-sec">
        <p className="mg-section-label">Sign-in</p>
        <div className="mg-card">
          <p className="mg-sub" style={{ margin: 0 }}>
            {method} This browser stays signed in until you sign out.
          </p>
        </div>
        <div style={{ height: 10 }} />
        <PasskeyOffer session={session} onSessionChange={onSessionChange} variant="setting" />
      </section>

      {/* Keystore backup (portable, no secrets) */}
      <section className="mg-rec-sec">
        <p className="mg-section-label">Keystore backup</p>
        <div className="mg-card">
          <p className="mg-sub">
            Export a portable file of your keynames and certificates to move between
            the app and web. It contains <b>no secrets</b> — your recovery phrase
            and any imported keys are never in it, so keep those separately.
          </p>
          <button className="mg-btn mg-btn--ghost" onClick={exportBackup} disabled={exporting}>
            {exporting ? <span className="mg-spin" /> : null}
            {exporting ? "Exporting…" : "Export keystore (.nacho)"}
          </button>
          <div style={{ height: 10 }} />
          <button className="mg-btn mg-btn--ghost" onClick={() => fileRef.current?.click()}>
            Import keystore
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,.nacho"
            onChange={onImportFile}
            hidden
          />
          {backupMsg && <p className={backupMsg.ok ? "mg-ok-note" : "mg-err"}>{backupMsg.text}</p>}
        </div>
      </section>

      <button className="mg-btn mg-btn--danger" onClick={onSignOut}>
        Sign out of this browser
      </button>

      <p className="mg-note">
        Signing out wipes your keys from this browser. You can always sign back in
        with your passkey or seed phrase.
      </p>
    </>
  );
}
