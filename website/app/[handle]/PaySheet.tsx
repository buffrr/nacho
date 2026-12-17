"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";
import { coinGlyph } from "@/lib/coinGlyphs";
import type { PaySheet as PaySheetModel, PaySheetRow, PayMethod } from "@/lib/payment";

// The web pay sheet (PAY-BUTTON.md §5.2), built to the PaySheet board: a centred
// white modal, a flat list of coin rows split by hairlines (one combined Bitcoin
// row expandable into its methods, then stablecoins and other coins), each with a
// black squircle mark, an "Open wallet" pill where a link exists, and circular
// Copy / QR icon buttons. Consumes the shared PaySheet model.

const INK = "#1C1917";
const MUTED = "#6E6E73";
const PILL_BG = "#EFEFF2";
const LINE = "#E5E5EA";
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
// Self-contained font so the sheet never inherits a themed profile's CSS vars
// (which made its text green + monospace).
const FONT = `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;

function Qr({ text, size = 176 }: { text: string; size?: number }) {
  const d = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const pad = 2;
    let path = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + pad},${r + pad}h1v1h-1z`;
    return { path, total: n + pad * 2 };
  }, [text]);
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "6px 0 10px" }}>
      <svg width={size} height={size} viewBox={`0 0 ${d.total} ${d.total}`} aria-hidden="true" style={{ borderRadius: 12, boxShadow: `inset 0 0 0 1px ${LINE}` }}>
        <rect width={d.total} height={d.total} rx="2" fill="#FFFFFF" />
        <path d={d.path} fill={INK} />
      </svg>
    </div>
  );
}

// The coin mark: a brand-coloured squircle with the glyph in white (falls back to
// a neutral squircle + the coin's initial for marks we don't carry a path for).
function Glyph({ iconKey, title, size = 32 }: { iconKey: string; title: string; size?: number }) {
  const g = coinGlyph(iconKey);
  return (
    <span aria-hidden="true" style={{ flex: `0 0 ${size}px`, width: size, height: size, borderRadius: 8, background: g?.color ?? "#8A857E", color: "#FFFFFF", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: Math.round(size * 0.5), fontWeight: 700, letterSpacing: "-0.02em" }}>
      {g ? (
        <svg width={Math.round(size * 0.56)} height={Math.round(size * 0.56)} viewBox={`0 0 ${g.vb} ${g.vb}`} fill="#FFFFFF" aria-hidden="true">
          {g.d.map((dd, i) => <path key={i} d={dd} fillRule="evenodd" clipRule="evenodd" />)}
        </svg>
      ) : (title.trim().charAt(0).toUpperCase() || "·")}
    </span>
  );
}

// A round 44px icon button (Copy / QR), neutral by default, inked when active.
function IconBtn({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} aria-pressed={active} onClick={onClick}
      style={{ flex: "none", width: 44, height: 44, padding: 0, border: 0, borderRadius: "50%", background: active ? "#ECECEF" : "transparent", color: active ? INK : MUTED, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "background 0.12s ease, color 0.12s ease" }}>
      {children}
    </button>
  );
}

const copyIcon = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" /></svg>
);
const checkIcon = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
);
const qrIcon = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" /><path d="M13.5 13.5h2.8v2.8h-2.8zM17.2 17.2H20V20h-2.8zM20 13.5v.2M13.5 20v-.2" /></svg>
);

function CopyBtn({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch { /* clipboard denied */ }
  };
  return (
    <IconBtn label={done ? `${label} copied` : `Copy ${label.toLowerCase()}`} onClick={copy} active={done}>
      <span style={{ color: done ? "#197A43" : "inherit", display: "inline-flex" }}>{done ? checkIcon : copyIcon}</span>
    </IconBtn>
  );
}

// The right-hand controls on a row / method: an Open-wallet pill (when there's a
// link), then Copy and QR.
function Controls({ link, value, copyLabel, qrOn, onToggleQr, openLabel }: { link: string | null; value: string; copyLabel: string; qrOn: boolean; onToggleQr: () => void; openLabel: string }) {
  return (
    <div style={{ marginLeft: "auto", flex: "none", display: "flex", alignItems: "center" }}>
      {link ? (
        <a href={link} aria-label={openLabel} style={{ height: 34, minWidth: 64, boxSizing: "border-box", padding: "0 16px", marginRight: 4, borderRadius: 999, background: PILL_BG, color: INK, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>
          Open wallet
        </a>
      ) : null}
      <CopyBtn value={value} label={copyLabel} />
      <IconBtn label={qrOn ? "Hide QR code" : "Show a QR code"} onClick={onToggleQr} active={qrOn}>{qrIcon}</IconBtn>
    </div>
  );
}

// One of the Bitcoin family's individual methods, revealed under the combined row.
function MethodRow({ m }: { m: PayMethod }) {
  const [qr, setQr] = useState(false);
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px 12px", minHeight: 56, boxSizing: "border-box", padding: "6px 8px 6px 20px" }}>
        <Glyph iconKey={m.iconKey} title={m.label} size={28} />
        <div style={{ flex: "1 1 150px", minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          <span style={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, letterSpacing: "-0.005em", color: INK }}>{m.label}</span>
          <span style={{ fontSize: 13, lineHeight: "18px", color: MUTED, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.display}</span>
        </div>
        <Controls link={m.link} value={m.value} copyLabel={m.label} openLabel={`Open wallet to pay with ${m.label}`} qrOn={qr} onToggleQr={() => setQr((v) => !v)} />
      </div>
      {qr ? <Qr text={m.link ?? m.value} /> : null}
    </div>
  );
}

function Divider() {
  return <div aria-hidden="true" style={{ height: 1, marginLeft: 64, background: LINE }} />;
}

function Row({ row, last }: { row: PaySheetRow; last: boolean }) {
  const [qr, setQr] = useState(false);
  const [open, setOpen] = useState(false);
  const n = row.methods.length;
  const hasMethods = n > 1;
  // Subtitle: the Bitcoin family's method names; else a stablecoin's network
  // warning; else the truncated address.
  const sub = row.subtitle ?? row.note ?? row.display;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px 12px", minHeight: 64, boxSizing: "border-box", padding: "10px 8px 10px 20px" }}>
        <Glyph iconKey={row.iconKey} title={row.title} />
        <div style={{ flex: "1 1 150px", minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          <span style={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, letterSpacing: "-0.005em", color: INK }}>{row.title}</span>
          <span style={{ fontSize: 13, lineHeight: "18px", color: MUTED, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub}</span>
        </div>
        <Controls link={row.link} value={row.value} copyLabel={row.network ? `${row.network} address` : "Address"} openLabel={`Open wallet to pay with ${row.title}`} qrOn={qr} onToggleQr={() => setQr((v) => !v)} />
      </div>
      {qr ? <Qr text={row.link ?? row.value} /> : null}
      {hasMethods ? (
        <div style={{ padding: "0 8px 6px 54px", marginTop: -4 }}>
          <button type="button" onClick={() => setOpen((v) => !v)}
            style={{ minHeight: 44, padding: "0 10px 0 0", border: 0, background: "transparent", color: MUTED, display: "inline-flex", alignItems: "center", gap: 4, font: "inherit", fontFamily: FONT, fontSize: 15, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap" }}>
            {open ? "Hide" : "Show"} {n === 2 ? "both ways to pay" : `all ${n} ways to pay`}
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.18s ease" }}><path d="M5 9l7 7 7-7" /></svg>
          </button>
        </div>
      ) : null}
      {open ? row.methods.map((m) => <MethodRow key={m.label + m.value} m={m} />) : null}
      {!last ? <Divider /> : null}
    </div>
  );
}

export function PaySheet({ pay, onClose }: { pay: PaySheetModel; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pay.title}
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(28, 25, 23, 0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px", boxSizing: "border-box", color: INK, fontFamily: FONT, animation: "nachoFade 0.2s both" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 520, maxHeight: "88vh", display: "flex", flexDirection: "column", background: "#FFFFFF", color: INK, fontFamily: FONT, borderRadius: 16, boxShadow: "0 24px 64px rgba(0, 0, 0, 0.28)", animation: `nachoRise 0.26s ${EASE} both` }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, padding: "16px 10px 10px 20px", flex: "none" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, lineHeight: "28px", fontWeight: 700, letterSpacing: "-0.02em", color: INK }}>{pay.title}</h2>
            <p style={{ margin: "2px 0 0", fontSize: 15, lineHeight: "22px", letterSpacing: "-0.005em", color: MUTED }}>Choose how to pay.</p>
          </div>
          <button type="button" onClick={onClose} style={{ minHeight: 44, padding: "0 10px", border: 0, borderRadius: 12, background: "transparent", color: INK, display: "inline-flex", alignItems: "center", font: "inherit", fontFamily: FONT, fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
            Done
          </button>
        </div>
        <div style={{ overflowY: "auto", padding: "2px 0 10px" }}>
          {pay.rows.map((row, i) => <Row key={row.id} row={row} last={i === pay.rows.length - 1} />)}
        </div>
      </div>
    </div>
  );

  // Portal to <body> so the overlay escapes the themed profile container — both
  // its CSS vars (colour/font) and any ancestor filter/transform that would
  // otherwise break position:fixed and strand the sheet mid-page.
  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}
