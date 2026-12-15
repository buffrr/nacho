"use client";

import { recordMeta, recordGroup, glyphBackground, displayValue } from "@/lib/records";
import { KeynameAvatar } from "../KeynameAvatar";
import { Icon } from "@/lib/icons";
import { resolveTint, type TintRecord } from "@/lib/theme/tint";
import type { PreviewRec } from "./types";

function Glyph({ type, recKey, size = 30, ink }: { type: string; recKey: string; size?: number; ink?: { chip: string; fg: string } | null }) {
  const meta = recordMeta(type, recKey);
  if (ink) {
    return (
      <span className="mg-glyph" style={{ width: size, height: size, background: ink.chip, color: ink.fg }} aria-hidden="true">
        <Icon name={meta.icon} size={Math.round(size * 0.52)} />
      </span>
    );
  }
  if (meta.icon === "hackernews") {
    return (
      <span className="mg-glyph" style={{ width: size, height: size, background: "#e8e8ec", color: "#1c1917", fontSize: Math.round(size * 0.35), fontWeight: 700 }} aria-hidden="true">HN</span>
    );
  }
  return (
    <span className="mg-glyph" style={{ width: size, height: size, background: glyphBackground(meta) }} aria-hidden="true">
      <Icon name={meta.icon} size={Math.round(size * 0.52)} />
    </span>
  );
}

// The live preview — the real profile at ~300px in a plain outlined card. A tint
// recolours the card (page + wash + secondary) and, with icon tinting, the glyphs.
export default function LivePreview({ handle, recs, theme }: { handle: string; recs: PreviewRec[]; theme?: TintRecord | null }) {
  const tint = resolveTint(theme ?? null, handle, false);
  const ink = tint.tintIcons ? { chip: tint.iconChip, fg: tint.iconFg } : null;
  const cardStyle: React.CSSProperties | undefined = tint.isDefault
    ? undefined
    : { background: `radial-gradient(120% 200px at 50% -24px, ${tint.wash}, ${tint.page})`, color: tint.text };
  const mutedStyle: React.CSSProperties | undefined = tint.isDefault ? undefined : { color: tint.secondary };

  const withValue = recs.filter((r) => r.value.trim());
  const note = withValue.find((r) => recordGroup(r.key, recordMeta(r.type, r.key)) === "note");
  const pay = withValue.find((r) => recordGroup(r.key, recordMeta(r.type, r.key)) === "pay");
  const list = withValue.filter((r) => r !== note && r !== pay && recordGroup(r.key, recordMeta(r.type, r.key)) === "link");
  const verified = list.filter((r) => r.verified);
  const others = list.filter((r) => !r.verified);
  const name = handle.split("@")[0].replace(/^@/, "");

  const row = (r: PreviewRec, i: number) => {
    const meta = recordMeta(r.type, r.key);
    return (
      <div key={`${r.type}:${r.key}:${i}`} className="mg-prev-row">
        <Glyph type={r.type} recKey={r.key} size={30} ink={ink} />
        <span className="mg-prev-row-label">{meta.label}</span>
        <span className="mg-prev-row-val" style={mutedStyle}>{displayValue(r.key, r.value)}</span>
        {r.verified && (
          <svg width="14" height="14" viewBox="0 0 24 24" aria-label="Verified" style={{ flex: "0 0 14px" }}>
            <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" />
            <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" />
            <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
    );
  };

  return (
    <div className="mg-prev-card mg-prev-card--default" style={cardStyle}>
      <div className="mg-prev-av"><KeynameAvatar name={handle} size={56} /></div>
      <p className="mg-prev-handle">{handle}</p>
      <p className="mg-prev-sov">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#197a43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
        Sovereign
      </p>
      {note && <p className="mg-prev-bio" style={mutedStyle}>{note.value}</p>}

      <div className="mg-prev-rows">
        {pay && (
          <div className="mg-prev-pay">
            <Glyph type={pay.type} recKey={pay.key} size={34} ink={ink} />
            <span className="mg-prev-pay-main">
              <span className="mg-prev-pay-title">Pay {name}</span>
              <span className="mg-prev-pay-sub" style={mutedStyle}>Opens your wallet</span>
            </span>
          </div>
        )}
        {verified.length > 0 && <p className="mg-prev-group" style={mutedStyle}>Verified accounts</p>}
        {verified.map(row)}
        {others.length > 0 && <p className="mg-prev-group" style={mutedStyle}>Other links</p>}
        {others.map(row)}
        {list.length === 0 && !pay && !note && (
          <p className="mg-prev-empty" style={mutedStyle}>Add records to build your page.</p>
        )}
      </div>
    </div>
  );
}
