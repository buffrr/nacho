"use client";

import type { ReactNode } from "react";
import { recordMeta, recordGroup, glyphBackground } from "@/lib/records";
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

// Small record glyph (matches HandleEditor): HN gets a neutral "HN" tile.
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

// The SVG displacement filters the terminal wobble references.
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

// Live preview of the handle's public page — the right column of the desktop
// workspace. Fed the editor's current (possibly unsaved) rows AND theme, so it
// updates as you type or restyle. With a theme it renders the exact public
// ThemedProfile (fed the live rows + verification, no network); without one it
// keeps the lightweight default card.
export default function LivePreview({ handle, recs, theme }: { handle: string; recs: PreviewRec[]; theme?: ThemeRecord | null }) {
  const t = resolve(theme ?? null);

  const head = (
    <div className="mg-prev-head">
      <span className="mg-prev-title">Your page</span>
      <span className="mg-prev-live"><span className="mg-prev-dot" />Live</span>
    </div>
  );
  const foot = (
    <a className="mg-prev-link" href={`/${handle}`} target="_blank" rel="noopener noreferrer">
      nacho.io/{handle} ↗
    </a>
  );

  // The "screen": the real page at full phone width, rendered the same either
  // way and scaled down by the device frame below.
  let screen: ReactNode;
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
    screen = (
      <div className="mg-prev-screen lp-profile mg-prev-themed" data-details={t.details ?? undefined} style={{ background: "var(--bg)", color: "var(--text)", fontFamily: "var(--font)", ...(toCssVars(t) as React.CSSProperties) }}>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        {fontHref && <link rel="stylesheet" href={fontHref} />}
        {t.fx.wobble && <WobbleDefs />}
        {t.fx.scanlines && <div className="nacho-scanlines" aria-hidden />}
        {t.details === "amber" && <div className="nacho-vignette" aria-hidden />}
        <div className="mg-prev-pagepad"><ThemedProfile data={data} t={t} outcomes={outcomes} /></div>
      </div>
    );
  } else {
    screen = <div className="mg-prev-screen mg-prev-screen--default">{DefaultCard({ handle, recs })}</div>;
  }

  return (
    <>
      {head}
      <div className="mg-prev-stage">
        <div className="mg-prev-device" aria-hidden={false}>
          {screen}
        </div>
      </div>
      {foot}
    </>
  );
}

// The default (un-themed) page preview — a centred profile card, matching the
// live site's default look, sized for the phone screen.
function DefaultCard({ handle, recs }: { handle: string; recs: PreviewRec[] }) {
  const withValue = recs.filter((r) => r.value.trim());
  const note = withValue.find((r) => recordGroup(r.key, recordMeta(r.type, r.key)) === "note");
  const pay = withValue.find((r) => recordGroup(r.key, recordMeta(r.type, r.key)) === "pay");
  const list = withValue.filter((r) => r !== note && r !== pay);
  const name = handle.split("@")[0].replace(/^@/, "");
  return (
    <div className="mg-prev-pagepad">
      <div className="mg-prev-card">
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
          {list.map((r, i) => {
            const meta = recordMeta(r.type, r.key);
            return (
              <div key={`${r.type}:${r.key}:${i}`} className="mg-prev-row">
                <Glyph type={r.type} recKey={r.key} size={30} />
                <span className="mg-prev-row-label">{meta.label}</span>
                <span className="mg-prev-row-val">{r.value}</span>
                {r.verified && (
                  <svg width="14" height="14" viewBox="0 0 24 24" aria-label="Verified" style={{ flex: "0 0 14px" }}>
                    <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" />
                    <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" />
                    <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
            );
          })}
          {list.length === 0 && !pay && !note && (
            <p className="mg-prev-empty">Add records to build your page.</p>
          )}
        </div>
      </div>
    </div>
  );
}
