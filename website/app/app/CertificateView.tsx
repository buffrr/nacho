"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { resolveCerts, exportCert } from "@/lib/fabric";
import { bytesToBase64, base64ToBytes } from "@/lib/keystore-format";
import {
  certStateOf,
  chainRows,
  anchoringCommitment,
  committedAtFromHeight,
  etaText,
  getCachedChain,
  setCachedChain,
  isFinalCached,
  type CertResolved,
  type CertState,
  type ChainRow,
} from "@/lib/cert";
import { getCachedCert, setCachedCert } from "./cache";

// The certificate behind a keyname: its lifecycle state (provisional →
// confirming → final), the anchoring chain (which parent zone's on-chain
// commitment covers it), export, and replace. Rendered as the editor's
// "Certificate" tab. Mirrors the app's CertificateView + CertificateChain,
// resolved in the browser via fabric (resolveWithCerts). "handle" = keyname.

const GREEN = "#197A43";
const AMBER = "#B8730D";
const INK = "#1C1917";
const MUTED = "#6F6860";
const LINE = "#F1EBE2";

const card = {
  background: "#FFFFFF",
  borderRadius: 24,
  boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)",
} as const;

// ── little inline icons (stroke, currentColor) ──────────────────────────────
const Clock = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
const Seal = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8.5 12.2l2.3 2.3 4.7-5" /></svg>
);
const ArrowDown = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
);
const Pen = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
);
const Copy = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h8" /></svg>
);

// ── small formatters ────────────────────────────────────────────────────────
const fmtAgo = (ms: number): string => {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${Math.max(1, m)} minute${m === 1 ? "" : "s"}`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"}`;
};
const fmtDate = (ms: number): string =>
  new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const shortRoot = (root: string): string =>
  root.length > 18 ? `${root.slice(0, 10)}…${root.slice(-6)}` : root;

type Hero = { tone: "green" | "muted"; icon: ReactNode; title: string; desc: string; note?: string };

function heroFor(state: CertState, r: CertResolved): Hero {
  const tip = typeof r.zone.anchor === "number" ? r.zone.anchor : null;
  const anchoring = anchoringCommitment(r);
  const now = Date.now();
  if (state === "final") {
    const at = anchoring ? committedAtFromHeight(anchoring.commitment.blockHeight, tip, now) : null;
    return {
      tone: "green",
      icon: <Seal />,
      title: at ? `Final · anchored ${fmtDate(at)}` : "Final",
      desc: "Ownership is proven on-chain and can’t be revoked.",
    };
  }
  if (state === "confirming") {
    const c = anchoring?.commitment ?? null;
    const at = c ? committedAtFromHeight(c.blockHeight, tip, now) : null;
    const eta = c && c.confirmations != null ? etaText(c.confirmations) : "shortly";
    const committed = at ? `Committed on-chain ${fmtAgo(now - at)} ago. ` : "";
    return {
      tone: "muted",
      icon: <Clock />,
      title: "Anchored, confirming",
      desc: `${committed}Becomes irreversible ${eta === "shortly" ? "shortly" : `in ${eta}`}.`,
      note: "Until then the operator can still replace this commitment. If they do, nacho fetches the new certificate.",
    };
  }
  return {
    tone: "muted",
    icon: <Clock />,
    title: "Provisional",
    desc: "This certificate isn’t committed to Bitcoin yet, so whoever issued it can still revoke or replace it. It becomes permanent once your keyname is anchored — usually within a few days.",
    note: "Your keyname works and its records publish normally in the meantime.",
  };
}

const CHIP: Record<CertState, { label: string; color: string }> = {
  provisional: { label: "Provisional", color: MUTED },
  confirming: { label: "Confirming", color: MUTED },
  final: { label: "Final", color: GREEN },
};
const ROLE: Record<"leaf" | "parent" | "root", string> = {
  leaf: "This keyname",
  parent: "Parent zone",
  root: "Root zone",
};

export default function CertificateView({ handle }: { handle: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [resolved, setResolved] = useState<CertResolved | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState("");
  const [imported, setImported] = useState(false);
  const [importErr, setImportErr] = useState("");
  const [nonce, setNonce] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    // Seed instantly from the in-memory cache; only re-fetch when it isn't final
    // (a final chain is immutable).
    const cached = getCachedChain(handle);
    if (cached) {
      setResolved(cached);
      setLoading(false);
    }
    if (cached && isFinalCached(handle) && nonce === 0) return;
    setLoading(!cached);
    setError(false);
    resolveCerts(handle)
      .then((r) => {
        if (!active) return;
        if (r) {
          setResolved(r);
          setCachedChain(handle, r);
        } else if (!cached) setError(true);
      })
      .catch(() => active && !cached && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [handle, nonce]);

  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  const doExport = async () => {
    setExportErr("");
    setExporting(true);
    try {
      let bytes: Uint8Array;
      try {
        bytes = await exportCert(handle);
        if (!bytes || !bytes.length) throw new Error("empty");
      } catch {
        // Fall back to a locally-imported certificate, if any.
        const cached = getCachedCert(handle);
        if (!cached) throw new Error("no cert");
        bytes = base64ToBytes(cached);
      }
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/octet-stream" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${handle}.spacecert`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportErr("No certificate to export yet. It’ll be here once your keyname is anchored.");
    } finally {
      setExporting(false);
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setImportErr("");
    setImported(false);
    try {
      if (file.size === 0 || file.size > 2_000_000) {
        setImportErr("That file doesn’t look like a certificate.");
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!bytes.length) {
        setImportErr("That file doesn’t look like a certificate.");
        return;
      }
      setCachedCert(handle, bytesToBase64(bytes));
      setImported(true);
    } catch {
      setImportErr("Couldn’t read that file. Try again.");
    }
  };

  const container = (children: ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 680 }}>{children}</div>
  );

  if (loading) {
    return container(
      <div style={{ ...card, padding: "20px 22px", display: "flex", alignItems: "center", gap: 12, color: MUTED }}>
        <span className="mg-spin" /> Loading certificate…
      </div>,
    );
  }

  if (error || !resolved) {
    return container(
      <div style={{ ...card, padding: "22px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#3D3833" }}>
          Couldn’t load this keyname’s certificate. It may not have one yet, or the relays are unreachable right now.
        </p>
        <button type="button" onClick={() => setNonce((n) => n + 1)} style={{ alignSelf: "flex-start", height: 44, padding: "0 18px", border: 0, borderRadius: 999, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", background: INK, color: "#FFFFFF" }}>Try again</button>
      </div>,
    );
  }

  const state = certStateOf(resolved.zone);
  const hero = heroFor(state, resolved);
  const rows = chainRows(resolved);
  const heroColor = hero.tone === "green" ? GREEN : MUTED;

  const edgeRow = (row: Extract<ChainRow, { kind: "edge" }>, key: string) => {
    const c = row.commitment;
    if (!c) {
      return (
        <div key={key} style={{ display: "flex", gap: 12, padding: "12px 20px", color: AMBER }}>
          <span style={{ flex: "0 0 20px", marginTop: 1 }}><Clock /></span>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>No commitment yet</span>
            <span style={{ fontSize: 13, color: MUTED }}>{row.parentName} hasn’t published a root covering this keyname.</span>
          </div>
        </div>
      );
    }
    const headColor = row.included ? MUTED : AMBER;
    return (
      <div key={key} style={{ display: "flex", gap: 12, padding: "12px 20px" }}>
        <span style={{ flex: "0 0 20px", marginTop: 1, color: headColor }}>{row.included ? <ArrowDown /> : <Pen />}</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0, flex: 1 }}>
          <span style={{ fontSize: 13.5, fontWeight: 600, color: headColor }}>
            {row.included ? "Included in this commitment" : `Signed by ${row.parentName} · provably not yet included in`}
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {c.root && (
              <button type="button" onClick={() => copy(c.root!, key)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: 0, border: 0, background: "transparent", font: "inherit", cursor: "pointer", textAlign: "left" }}>
                <span style={{ fontSize: 13, color: MUTED }}>Root</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontFamily: "var(--font-mono, ui-monospace), monospace", color: INK }}>
                  {copied === key ? "Copied ✓" : shortRoot(c.root)}
                  {copied !== key && <span style={{ color: "#B8AE9F" }}><Copy /></span>}
                </span>
              </button>
            )}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <span style={{ fontSize: 13, color: MUTED }}>Block</span>
              <span style={{ fontSize: 13, color: INK }}>{c.blockHeight.toLocaleString()}</span>
            </div>
            {row.included && c.confirmations != null && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <span style={{ fontSize: 13, color: MUTED }}>Confirmations</span>
                <span style={{ fontSize: 13, color: INK }}>{c.confirmations.toLocaleString()}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return container(
    <>
      {/* Status hero */}
      <div style={{ ...card, padding: "20px 22px", display: "flex", gap: 14 }}>
        <span style={{ flex: "0 0 40px", width: 40, height: 40, borderRadius: 12, display: "grid", placeItems: "center", background: hero.tone === "green" ? "#E3F3E8" : "#F3ECE1", color: heroColor }}>{hero.icon}</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
          <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em", color: hero.tone === "green" ? GREEN : INK }}>{hero.title}</span>
          <span style={{ fontSize: 14, lineHeight: 1.5, color: "#3D3833" }}>{hero.desc}</span>
          {hero.note && <span style={{ fontSize: 13, lineHeight: 1.45, color: MUTED, marginTop: 2 }}>{hero.note}</span>}
        </div>
      </div>

      {/* Chain */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 style={{ margin: "0 2px", fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em" }}>How this keyname is anchored</h2>
        <div style={{ ...card, overflow: "hidden" }}>
          {rows.map((row, i) => {
            if (row.kind === "zone") {
              const chip = CHIP[row.state];
              return (
                <div key={`z${i}`} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 62, padding: "0 20px", borderTop: i === 0 ? "none" : `1px solid ${LINE}` }}>
                  <div style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                    <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.name}</span>
                    <span style={{ fontSize: 13, color: MUTED }}>{ROLE[row.role]}</span>
                  </div>
                  <span style={{ flex: "0 0 auto", fontSize: 13, fontWeight: 600, color: chip.color }}>{chip.label}</span>
                </div>
              );
            }
            return <div key={`e${i}`} style={{ borderTop: `1px solid ${LINE}`, background: "#FCFAF6" }}>{edgeRow(row, `e${i}`)}</div>;
          })}
        </div>
        <p style={{ margin: "0 6px", fontSize: 13, lineHeight: 1.5, color: MUTED }}>A zone is included in the commitment its parent publishes. Tap a root to copy it.</p>
      </div>

      {/* Export */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <button type="button" onClick={doExport} disabled={exporting} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, height: 48, padding: "0 20px", border: 0, borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", background: "#FFFFFF", color: INK, boxShadow: "inset 0 0 0 1.5px #1C1917", opacity: exporting ? 0.6 : 1 }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M8 11l4 4 4-4" /><path d="M5 21h14" /></svg>
          {exporting ? "Exporting…" : "Export certificate"}
        </button>
        <p style={{ margin: "0 2px", fontSize: 13, lineHeight: 1.5, color: MUTED }}>
          {state === "final"
            ? "This certificate proves the keyname is yours. Keep a copy somewhere safe."
            : "Worth waiting — the final certificate supersedes this one, and that’s the copy to keep."}
        </p>
        {exportErr && <p className="mg-err" style={{ margin: 0 }}>{exportErr}</p>}
      </div>

      {/* Replace / import */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 20, borderTop: `1px solid ${LINE}` }}>
        <h2 style={{ margin: "0 2px", fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em" }}>Replace certificate</h2>
        <input ref={fileRef} type="file" accept=".spacecert,application/octet-stream,application/json" onChange={onFile} style={{ display: "none" }} />
        <button type="button" onClick={() => fileRef.current?.click()} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, height: 48, padding: "0 20px", border: 0, borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", background: "#F3ECDF", color: INK, boxShadow: "inset 0 0 0 1px #E0D4BF" }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3M8 7l4-4 4 4" /><path d="M5 21h14" /></svg>
          Upload certificate file
        </button>
        <p style={{ margin: "0 2px", fontSize: 13, lineHeight: 1.5, color: MUTED }}>
          Only needed if the certificate didn’t arrive on its own — upload the <code style={{ fontFamily: "var(--font-mono, ui-monospace), monospace", fontSize: 12.5 }}>.spacecert</code> you were sent for <strong style={{ fontWeight: 600, color: INK }}>{handle}</strong>. It’s used to publish if the network copy isn’t ready yet.
        </p>
        {imported && <p className="mg-ok-note" style={{ margin: 0 }}>Certificate added.</p>}
        {importErr && <p className="mg-err" style={{ margin: 0 }}>{importErr}</p>}
      </div>
    </>,
  );
}
