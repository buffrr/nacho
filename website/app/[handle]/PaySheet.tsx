"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";
import { coinGlyph } from "@/lib/coinGlyphs";
import type { PaySheet as PaySheetModel, PaySheetRow, PayMethod } from "@/lib/payment";

// The web pay sheet (PAY-BUTTON.md §5.2) — the browser counterpart to the iOS
// SwiftUI sheet and the RN sheet. Consumes the shared PaySheet model: one
// combined Bitcoin row (expandable into its methods), stablecoin rows (copy + QR
// only, with a network note), and the other coins (Open wallet where a link
// exists). Desktop leads with the QR; phone leads with Open wallet.

const ACCENT = "#E66C1A";
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

function Qr({ text, size = 190 }: { text: string; size?: number }) {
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
    <svg width={size} height={size} viewBox={`0 0 ${d.total} ${d.total}`} aria-hidden="true" style={{ borderRadius: 10 }}>
      <rect width={d.total} height={d.total} rx="2" fill="#ffffff" />
      <path d={d.path} fill="#1c1917" />
    </svg>
  );
}

// The coin's brand logo (white, on its brand-coloured squircle). Falls back to a
// neutral dot for coins with no brand mark (silent payments, liquid).
function CoinGlyph({ iconKey, size = 30 }: { iconKey: string; size?: number }) {
  const g = coinGlyph(iconKey);
  const bg = g?.color ?? "#8A857E";
  return (
    <span aria-hidden="true" style={{ flex: `0 0 ${size}px`, width: size, height: size, borderRadius: 8, background: bg, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
      {g ? (
        <svg width={Math.round(size * 0.66)} height={Math.round(size * 0.66)} viewBox={`0 0 ${g.vb} ${g.vb}`} fill="#FFFFFF" aria-hidden="true">
          {g.d.map((d, i) => <path key={i} d={d} fillRule="evenodd" clipRule="evenodd" />)}
        </svg>
      ) : null}
    </span>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch { /* clipboard denied */ }
  };
  return (
    <button type="button" onClick={copy} style={btnStyle(false)}>
      {done ? `${label} copied` : "Copy"}
    </button>
  );
}

function btnStyle(filled: boolean): CSSProperties {
  return {
    flex: "0 1 auto",
    minWidth: 68,
    padding: "9px 16px",
    borderRadius: 10,
    border: 0,
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 600,
    background: filled ? ACCENT : "rgba(0,0,0,0.06)",
    color: filled ? "#FFFFFF" : "#1C1917",
  };
}

function Actions({ link, value, copyConfirm, qrFirst }: { link: string | null; value: string; copyConfirm: string; qrFirst: boolean }) {
  const [qr, setQr] = useState(qrFirst);
  return (
    <>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {link ? (
          <a href={link} style={{ ...btnStyle(true), textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
            Open wallet
          </a>
        ) : null}
        <CopyButton value={value} label={copyConfirm} />
        <button type="button" onClick={() => setQr((v) => !v)} style={btnStyle(false)}>
          {qr ? "Hide QR" : "QR"}
        </button>
      </div>
      {qr ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "14px 0 4px" }}>
          <Qr text={link ?? value} />
        </div>
      ) : null}
    </>
  );
}

function Method({ m, qrFirst }: { m: PayMethod; qrFirst: boolean }) {
  return (
    <div style={{ paddingTop: 14, borderTop: "1px solid rgba(0,0,0,0.07)", marginTop: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <CoinGlyph iconKey={m.iconKey} size={24} />
        <span style={{ fontSize: 15, fontWeight: 600 }}>{m.label}</span>
        <span style={{ marginLeft: "auto", fontSize: 13, color: "#6F6860", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 150 }}>{m.display}</span>
      </div>
      <Actions link={m.link} value={m.value} copyConfirm={m.label} qrFirst={qrFirst} />
    </div>
  );
}

function Row({ row, qrFirst }: { row: PaySheetRow; qrFirst: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const hasMethods = row.methods.length > 1;
  return (
    <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 16, boxShadow: "0 1px 2px rgba(70,45,20,0.05), 0 8px 22px rgba(70,45,20,0.06)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <CoinGlyph iconKey={row.iconKey} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{row.title}</div>
          {row.subtitle ? <div style={{ fontSize: 13, color: "#6F6860", marginTop: 2 }}>{row.subtitle}</div> : null}
        </div>
        <span style={{ marginLeft: "auto", fontSize: 13, color: "#6F6860", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 130 }}>{row.display}</span>
      </div>

      <Actions link={row.link} value={row.value} copyConfirm={row.network ? `${row.network} address` : "Address"} qrFirst={qrFirst} />

      {row.note ? <p style={{ fontSize: 13, color: "#6F6860", margin: "10px 0 0" }}>{row.note}</p> : null}

      {hasMethods ? (
        <button type="button" onClick={() => setExpanded((v) => !v)} style={{ ...btnStyle(false), background: "transparent", color: ACCENT, padding: "10px 0 0", marginTop: 2 }}>
          {expanded ? "Hide payment methods" : `All ${row.methods.length} ways to pay`}
        </button>
      ) : null}
      {expanded ? row.methods.map((m) => <Method key={m.label + m.value} m={m} qrFirst={qrFirst} />) : null}
    </div>
  );
}

// Self-contained font/colour so the sheet never inherits a themed profile's
// CSS vars (which made its text green + monospace).
const SHEET_FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
const INK = "#1C1917";

export function PaySheet({ pay, onClose }: { pay: PaySheetModel; onClose: () => void }) {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    // Desktop → a centred modal that leads with the QR; phone → a bottom sheet
    // that leads with Open wallet.
    setDesktop(typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches);
  }, []);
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
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: desktop ? "center" : "flex-end", justifyContent: "center", padding: desktop ? 20 : 0, boxSizing: "border-box", color: INK, fontFamily: SHEET_FONT, animation: `nachoFade 0.2s both` }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 440, maxHeight: desktop ? "86vh" : "88vh", display: "flex", flexDirection: "column", background: "#F2F2F7", color: INK, fontFamily: SHEET_FONT, borderRadius: desktop ? 22 : "22px 22px 0 0", boxShadow: "0 12px 48px rgba(0,0,0,0.28)", animation: `nachoRise 0.28s ${EASE} both` }}
      >
        <div style={{ display: "flex", alignItems: "center", padding: "18px 18px 10px" }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: INK }}>{pay.title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ marginLeft: "auto", border: 0, background: "transparent", color: ACCENT, fontSize: 16, fontWeight: 600, cursor: "pointer", fontFamily: SHEET_FONT }}>
            Done
          </button>
        </div>
        <div style={{ overflowY: "auto", padding: "4px 16px 28px", display: "flex", flexDirection: "column", gap: 12 }}>
          {pay.rows.map((row) => <Row key={row.id} row={row} qrFirst={desktop} />)}
        </div>
      </div>
    </div>
  );

  // Portal to <body> so the overlay escapes the themed profile container — both
  // its CSS vars (colour/font) and any ancestor filter/transform that would
  // otherwise break position:fixed and strand the sheet mid-page.
  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}
