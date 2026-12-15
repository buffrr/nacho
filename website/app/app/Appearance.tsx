"use client";

import {
  TINT_STRENGTH_MIN as MIN,
  TINT_STRENGTH_MAX as MAX,
  avatarHue,
  type TintRecord,
} from "@/lib/theme/tint";

// The Appearance editor — the simplified tint (a hue + a strength, optionally with
// monochrome icons). Replaces the old six-theme editor. Edits a TintRecord; the
// parent (HandleEditor) holds it, feeds the live preview, and publishes
// serializeTint() as the handle's txt:theme record.

type Props = {
  value: TintRecord;
  handle: string;
  onChange: (next: TintRecord) => void;
  onReset: () => void;
  dirty: boolean;
  publishing: boolean;
  canEdit: boolean;
  result: { ok: boolean; msg: string } | null;
};

export default function Appearance({ value: r, handle, onChange, publishing }: Props) {
  const disabled = publishing;
  const hueNum = r.hue === "avatar" ? Math.round(avatarHue(handle || "a@bitcoin")) : Math.round(r.hue);
  const strengthPct = r.strength <= 0 ? 0 : Math.round(r.strength * 100);

  const setStrength = (pct: number) =>
    onChange({ ...r, strength: pct <= 0 ? 0 : Math.min(MAX, Math.max(MIN, pct / 100)) });
  const setHue = (h: number) => onChange({ ...r, hue: ((h % 360) + 360) % 360 });
  const matchAvatar = () => onChange({ ...r, hue: "avatar" });
  const toggleIcons = () => onChange({ ...r, tintIcons: !r.tintIcons });

  return (
    <div className="ap">
      <style>{`
        .ap-range { -webkit-appearance: none; appearance: none; width: 100%; height: 22px; border-radius: 11px; outline: none; cursor: pointer; }
        .ap-range::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; border-radius: 50%; background: #fff; border: 2px solid #1C1917; box-shadow: 0 1px 3px rgba(0,0,0,.25); cursor: pointer; }
        .ap-range::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 2px solid #1C1917; cursor: pointer; }
        .ap-range.str { background: #E5E5EA; }
        .ap-range.hue { background: linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00); }
      `}</style>

      <Section title="Tint" hint="Give your page a colour, or keep the clean default.">
        <Sub title={`Strength — ${r.strength <= 0 ? "Off (Default)" : `${strengthPct}%`}`}>
          <input className="ap-range str" type="range" min={0} max={100} value={strengthPct} disabled={disabled} aria-label="Tint strength" onChange={(e) => setStrength(Number(e.target.value))} />
        </Sub>

        <Sub title="Hue">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <input className="ap-range hue" type="range" min={0} max={359} value={hueNum} disabled={disabled} aria-label="Tint hue" onChange={(e) => setHue(Number(e.target.value))} />
            <button type="button" className={`ap-pill${r.hue === "avatar" ? " on" : ""}`} aria-pressed={r.hue === "avatar"} disabled={disabled} onClick={matchAvatar} style={{ whiteSpace: "nowrap" }}>Match avatar</button>
          </div>
        </Sub>

        <Toggle label="Tint icons" on={r.tintIcons} onClick={toggleIcons} />
        <p className="ap-sec-hint" style={{ margin: 0 }}>
          Tint icons recolours your social icons to one monochrome take on the hue, instead of their brand colours.
        </p>
      </Section>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="ap-sec">
      <div className="ap-sec-head">
        <h3 className="ap-sec-title">{title}</h3>
        {hint ? <p className="ap-sec-hint">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="ap-sub">
      <span className="ap-sub-title">{title}</span>
      {children}
    </div>
  );
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`ap-toggle${on ? " on" : ""}`} role="switch" aria-checked={on} onClick={onClick}>
      <span className="ap-toggle-track"><span className="ap-toggle-knob" /></span>
      <span>{label}</span>
    </button>
  );
}
