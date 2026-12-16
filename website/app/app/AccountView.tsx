"use client";

import { useRef, useState, type ReactNode } from "react";
import { buildManifest, downloadManifest, applyManifest } from "./backup";
import { migrateSeedToPasskey } from "@/lib/passkey";
import { setOfferState } from "./passkeyOfferStore";
import type { WebSession } from "./types";

// Account & recovery. The recovery phrase lives here (not on the dashboard), as
// a deliberate, out-of-the-way place — a passkey is only as durable as the
// provider account behind it, so the 12 words remain the real backup.
export default function AccountView({
  session,
  onBack,
  onSessionChange,
}: {
  session: WebSession;
  onBack: () => void;
  onSignOut: () => void; // sign-out lives in the app bar; kept for the call site
  onSessionChange: (s: WebSession) => void;
}) {
  const [showPhrase, setShowPhrase] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pkBusy, setPkBusy] = useState(false);
  const [pkMsg, setPkMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pkEligible = session.source === "seed" && !!session.mnemonic;

  const exportBackup = async () => {
    setBackupMsg(null);
    setExporting(true);
    try {
      downloadManifest(await buildManifest(session));
      setBackupMsg({ ok: true, text: "Keystore exported — no secrets in it, so keep your recovery phrase separately." });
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

  const addPasskey = async () => {
    if (!session.mnemonic) return;
    setPkBusy(true);
    setPkMsg(null);
    const res = await migrateSeedToPasskey(session.mnemonic);
    setPkBusy(false);
    if (res.ok) {
      setOfferState("done");
      onSessionChange({ ...session, source: "passkey", credentialId: res.seed.credentialId });
      setPkMsg({ ok: true, text: "Passkey added — you can sign in with it on this device." });
      return;
    }
    setPkMsg({
      ok: false,
      text:
        res.reason === "cancelled"
          ? "Cancelled — no passkey was added."
          : res.reason === "unsupported" || res.reason === "no-write"
            ? "This device's passkey provider can't store your seed. Keep using your recovery phrase."
            : "Couldn't set up the passkey. Try again.",
    });
  };

  const methodTitle =
    session.source === "passkey" ? "Signed in with a passkey"
    : session.source === "key" ? "Managing one keyname by its key"
    : "Signed in with your recovery phrase";

  return (
    <div style={{ width: "100%", maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 32 }}>
      <div>
        <button type="button" onClick={onBack} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, marginLeft: -2, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 15, fontWeight: 500, color: "#6E6E73", cursor: "pointer" }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
          Keynames
        </button>
        <h1 style={{ margin: 0, fontSize: 34, lineHeight: "40px", fontWeight: 700, letterSpacing: "-0.03em", color: "#1C1917" }}>Account</h1>
      </div>

      {/* Recovery phrase */}
      {session.mnemonic ? (
        <Section title="Recovery phrase" caption="Write the words down and keep them private. Anyone who has them controls your keynames.">
          <Row
            icon={<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5H7a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5zM9.5 12.5h5M9.5 16h5" /></svg>}
            title="12-word recovery phrase"
            sub="Restores your keynames anywhere, even if you lose your passkey or this device."
            action={<Pill label={showPhrase ? "Hide" : "Reveal"} onClick={() => setShowPhrase((v) => !v)} />}
          />
          {showPhrase && (
            <>
              <Divider />
              <div style={{ padding: "4px 16px 16px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px 14px" }}>
                  {session.mnemonic.split(/\s+/).map((w, i) => (
                    <span key={i} style={{ display: "inline-flex", alignItems: "baseline", gap: 7, fontSize: 15, fontWeight: 600 }}>
                      <span style={{ flex: "none", width: 18, fontSize: 12, fontWeight: 600, color: "#9A9AA4", textAlign: "right" }}>{i + 1}</span>
                      {w}
                    </span>
                  ))}
                </div>
                <button type="button" onClick={copy} style={{ marginTop: 14, display: "inline-flex", alignItems: "center", height: 36, padding: "0 16px", border: 0, borderRadius: 999, background: "#EFEFF2", color: "#1C1917", font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                  {copied ? "Copied" : "Copy phrase"}
                </button>
              </div>
            </>
          )}
        </Section>
      ) : null}

      {/* Sign-in */}
      <Section title="Sign-in" caption="A passkey stores your existing recovery phrase, so your keynames stay the same. Keep the phrase as your backup." note={pkMsg}>
        <Row
          icon={<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
          title={methodTitle}
          sub="This browser stays signed in until you sign out."
        />
        {pkEligible && (
          <>
            <Divider />
            <Row
              icon={<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4" /><path d="M11 12l8.5-8.5M16 7l3 3" /></svg>}
              title="Passkey"
              sub="Sign in with Face ID, Touch ID or a security key instead."
              action={<Pill label={pkBusy ? "Adding…" : "Add"} onClick={addPasskey} disabled={pkBusy} />}
            />
          </>
        )}
      </Section>

      {/* Keystore backup */}
      <Section title="Keystore backup" caption="The file contains no secrets. Your recovery phrase and any imported keys are never in it, so keep those separately." note={backupMsg}>
        <Row
          icon={<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5" /></svg>}
          title="Export keystore"
          sub="A .nacho file of your keynames and certificates."
          action={<Pill label={exporting ? "Exporting…" : "Export"} onClick={exportBackup} disabled={exporting} />}
        />
        <Divider />
        <Row
          icon={<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5V15M7.5 10.5L12 15l4.5-4.5M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5" /></svg>}
          title="Import keystore"
          sub="Move your keynames between the app and the web."
          action={<Pill label="Import" onClick={() => fileRef.current?.click()} />}
        />
        <input ref={fileRef} type="file" accept="application/json,.json,.nacho" onChange={onImportFile} hidden />
      </Section>
    </div>
  );
}

function Section({ title, caption, note, children }: { title: string; caption: string; note?: { ok: boolean; text: string } | null; children: ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ minHeight: 28, padding: "0 4px", display: "flex", alignItems: "center" }}>
        <h3 style={{ margin: 0, fontSize: 15, lineHeight: "22px", fontWeight: 600, letterSpacing: "-0.005em", color: "#1C1917" }}>{title}</h3>
      </div>
      <div style={{ background: "#FFFFFF", borderRadius: 16, overflow: "hidden" }}>{children}</div>
      {note && <p style={{ margin: 0, padding: "0 4px", fontSize: 13, lineHeight: "18px", color: note.ok ? "#197A43" : "#B4540F" }}>{note.text}</p>}
      <p style={{ margin: 0, padding: "0 4px", fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>{caption}</p>
    </section>
  );
}

function Row({ icon, title, sub, action }: { icon: ReactNode; title: string; sub: string; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 64, boxSizing: "border-box", padding: "10px 12px 10px 16px" }}>
      <span aria-hidden="true" style={{ flex: "none", width: 32, height: 32, borderRadius: 8, background: "#1C1917", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</span>
      <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
        <span style={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, letterSpacing: "-0.005em", color: "#1C1917" }}>{title}</span>
        <span style={{ fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>{sub}</span>
      </span>
      {action ? <span style={{ marginLeft: "auto", flex: "none", display: "flex", alignItems: "center" }}>{action}</span> : null}
    </div>
  );
}

function Pill({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} style={{ height: 34, minWidth: 64, padding: "0 16px", border: 0, borderRadius: 999, background: "#EFEFF2", color: "#1C1917", font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", opacity: disabled ? 0.6 : 1 }}>
      {label}
    </button>
  );
}

function Divider() {
  return <div aria-hidden="true" style={{ height: 1, marginLeft: 60, background: "#E5E5EA" }} />;
}
