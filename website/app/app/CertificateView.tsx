"use client";

import { useEffect, useState, type ReactNode } from "react";
import { resolveCerts, exportCert } from "@/lib/fabric";
import {
  certStateOf,
  chainRows,
  anchoringCommitment,
  committedAtFromHeight,
  etaText,
  type CertResolved,
  type CertState,
  type ChainRow,
} from "@/lib/cert";

// The certificate behind a keyname: its lifecycle state (provisional →
// confirming → final) and the anchoring chain (which parent zone's on-chain
// commitment covers it). Mirrors the app's CertificateView + CertificateChain,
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
const Shield = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z" /><path d="M9.5 12l1.8 1.8 3.2-3.6" /></svg>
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
      desc: "Ownership is proven on-chain and can’t be revoked. Nothing further gets issued.",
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

export default function CertificateView({
  handle,
  onBack,
}: {
  handle: string;
  onBack: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [resolved, setResolved] = useState<CertResolved | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState("");
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    resolveCerts(handle)
      .then((r) => {
        if (!active) return;
        if (r) setResolved(r);
        else setError(true);
      })
      .catch(() => active && setError(true))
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
      const bytes = await exportCert(handle);
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/octet-stream" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${handle}.spacecert`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportErr("Couldn’t export the certificate. Try again in a moment.");
    } finally {
      setExporting(false);
    }
  };

  const back = (
    <button
      type="button"
      onClick={onBack}
      style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 4, minHeight: 44, marginLeft: -4, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 15, fontWeight: 500, color: MUTED, cursor: "pointer" }}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
      {handle}
    </button>
  );

  const shell = (children: ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 680 }}>
      {back}
      <h1 style={{ margin: 0, fontSize: "clamp(26px, 4vw, 34px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.03em" }}>Certificate</h1>
      {children}
    </div>
  );

  if (loading) {
    return shell(
      <div style={{ ...card, padding: "20px 22px", display: "flex", alignItems: "center", gap: 12, color: MUTED }}>
        <span className="mg-spin" /> Loading certificate…
      </div>,
    );
  }

  if (error || !resolved) {
    return shell(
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

  return shell(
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
        <h2 style={{ margin: "4px 2px 0", fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em" }}>How this keyname is anchored</h2>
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
        <p style={{ margin: "2px 6px 0", fontSize: 13, lineHeight: 1.5, color: MUTED }}>A zone is included in the commitment its parent publishes. Tap a root to copy it.</p>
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
    </>,
  );
}
