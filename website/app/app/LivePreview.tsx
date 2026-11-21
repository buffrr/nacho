"use client";

import { recordMeta, recordGroup, glyphBackground, displayValue } from "@/lib/records";
import { Icon } from "@/lib/icons";
import { resolve, type ThemeRecord } from "@/lib/theme/theme";
import { toCssVars } from "@/lib/theme/web";
import { FONT_HREF } from "@/lib/theme/fonts";
import { ThemedProfile } from "../[handle]/ThemedProfile";
import type { Data } from "../ProfileCard";
import type { PreviewRec } from "./types";
import "@/lib/theme/theme.css";

const initials = (handle: string) =>
  (handle.split("@")[0].replace(/^@/, "").slice(0, 2) || "@").toLowerCase();
const AVATAR = "linear-gradient(160deg, #9BA7E4 0%, #7785D2 100%)";

function Glyph({ type, recKey, size = 30 }: { type: string; recKey: string; size?: number }) {
  const meta = recordMeta(type, recKey);
  if (meta.icon === "hackernews") {
    return (
      <span className="mg-glyph" style={{ width: size, height: size, background: "#efe9e1", color: "#1c1917", fontSize: Math.round(size * 0.35), fontWeight: 700 }} aria-hidden="true">HN</span>
    );
  }
  return (
    <span className="mg-glyph" style={{ width: size, height: size, background: glyphBackground(meta) }} aria-hidden="true">
      <Icon name={meta.icon} size={Math.round(size * 0.52)} />
    </span>
  );
}

function WobbleDefs() {
  const seeds = [3, 10, 17, 24];
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
      <defs>
        {seeds.map((seed, i) => (
          <filter key={i} id={`nacho-wq${i}`} x="-10%" y="-30%" width="120%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={seed} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={5} />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

// The live preview — the real profile at 300px, in a plain 1px-outlined card
// (no phone bezel, so a dark theme fills only the card). Themed pages render the
// shared ThemedProfile (resolver-driven seal + Pay); the default renders a
// compact centred profile.
export default function LivePreview({ handle, recs, theme }: { handle: string; recs: PreviewRec[]; theme?: ThemeRecord | null }) {
  const t = resolve(theme ?? null);

  if (!t.isDefault) {
    const withValue = recs.filter((r) => r.value.trim());
    const data: Data = {
      handle,
      found: true,
      sovereign: true,
      records: withValue.map((r) => ({ type: r.type, key: r.key, value: [r.value.trim()] })),
    };
    const outcomes: Record<string, { status: "verified"; platform: string; account: string; source: string; via: "platform"; accountId: null }> = {};
    for (const r of withValue) {
      if (r.verified) outcomes[`${r.type}:${r.key}:${r.value.trim()}`] = { status: "verified", platform: r.key, account: r.value.trim(), source: "preview", via: "platform", accountId: null };
    }
    const fontHref = FONT_HREF[t.font.name];
    return (
      <div className="mg-prev-card lp-profile mg-prev-themed" data-details={t.details ?? undefined} style={{ position: "relative", background: "var(--bg)", color: "var(--text)", fontFamily: "var(--font)", ...(toCssVars(t) as React.CSSProperties) }}>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        {fontHref && <link rel="stylesheet" href={fontHref} />}
        {t.fx.wobble && <WobbleDefs />}
        {t.fx.scanlines && <div className="nacho-scanlines" aria-hidden />}
        {t.details === "amber" && <div className="nacho-vignette" aria-hidden />}
        {/* Render the profile at full page width, then shrink to the column with
            `zoom` (collapses layout height, so no wrapping and no empty gap). */}
        <div className="mg-prev-zoom">
          <div className="mg-prev-pagepad"><ThemedProfile data={data} t={t} outcomes={outcomes} /></div>
        </div>
      </div>
    );
  }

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
        <Glyph type={r.type} recKey={r.key} size={30} />
        <span className="mg-prev-row-label">{meta.label}</span>
        <span className="mg-prev-row-val">{displayValue(r.key, r.value)}</span>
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
    <div className="mg-prev-card mg-prev-card--default">
      <div className="mg-prev-av" style={{ background: AVATAR }}>{initials(handle)}</div>
      <p className="mg-prev-handle">{handle}</p>
      <p className="mg-prev-sov">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#197a43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
        Sovereign
      </p>
      {note && <p className="mg-prev-bio">{note.value}</p>}

      <div className="mg-prev-rows">
        {pay && (
          <div className="mg-prev-pay">
            <Glyph type={pay.type} recKey={pay.key} size={34} />
            <span className="mg-prev-pay-main">
              <span className="mg-prev-pay-title">Pay {name}</span>
              <span className="mg-prev-pay-sub">Opens your wallet</span>
            </span>
          </div>
        )}
        {verified.length > 0 && <p className="mg-prev-group">Verified accounts</p>}
        {verified.map(row)}
        {others.length > 0 && <p className="mg-prev-group">Other links</p>}
        {others.map(row)}
        {list.length === 0 && !pay && !note && (
          <p className="mg-prev-empty">Add records to build your page.</p>
        )}
      </div>
    </div>
  );
}
