"use client";

import { useMemo } from "react";
import {
  BASES, EDITOR, GRADIENTS, FONTS, INK, luminance, minimal,
  type ThemeRecord, type BaseName, type TextChoice, type FontName, type LabelCase,
  type LinkShape, type LinkStyle, type IconStyle, type PictureShape, type Effect,
} from "@/lib/theme/theme";

// The Appearance editor — a faithful port of nacho-concept-theme-editor
// (Appearance.dc.html). Edits a sparse ThemeRecord; the parent holds it, feeds
// the live preview, and publishes minimal() as the handle's txt:theme record.
//
// No-dead-click: a control is only shown when changing it would actually change
// the page. Accent text and Glow need a dark background; the link Fill colour is
// ignored by outline rows; the details toggle only exists for terminal/amber.

type Props = {
  value: ThemeRecord;
  onChange: (next: ThemeRecord) => void;
  onSave: () => void;
  onReset: () => void;
  dirty: boolean;
  publishing: boolean;
  canEdit: boolean;
  result: { ok: boolean; msg: string } | null;
};

const bgCss = (v: string) => {
  const g = (GRADIENTS as Record<string, { angle: number; from: string; to: string }>)[v];
  return g ? `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})` : v;
};
const bgOf = (v: string) => (v in GRADIENTS ? GRADIENTS[v as keyof typeof GRADIENTS].mid : v);

// The detail chrome each detail base layers on — shown as read-only tags so you
// know what the "Theme details" switch controls.
const DETAIL_TAGS: Record<"terminal" | "amber", string[]> = {
  terminal: ["Left-aligned", "Prompt & blinking cursor", "## headings", "[ sovereign ] tag", "Solid Pay bar"],
  amber: ["Bracket frame", "Picture beside your name", "Glowing Sovereign dot", "Ruled headings with counts", "Pay bar with arrow", "Amber seal"],
};

export default function Appearance({ value: r, onChange, onSave, onReset, dirty, publishing, canEdit, result }: Props) {
  const base: BaseName = r.base ?? "nacho";
  const b = BASES[base];
  const e = {
    bg: r.bg ?? b.bg,
    text: r.text ?? b.text,
    font: r.font ?? b.font,
    labels: r.labels ?? b.labels,
    fill: r.links?.fill ?? b.fill,
    shape: r.links?.shape ?? b.shape,
    style: r.links?.style ?? b.style,
    icons: r.links?.icons ?? b.icons,
    pay: r.pay ?? b.pay,
    picture: r.picture?.shape ?? b.picture,
    ring: r.picture?.ring ?? b.ring,
    fx: r.fx ?? b.fx,
    details: b.details && (r.details ?? true),
  };
  const bgDark = luminance(bgOf(e.bg)) < 0.25;

  const set = (patch: Partial<ThemeRecord>) => onChange({ ...r, ...patch });
  const setLink = (patch: NonNullable<ThemeRecord["links"]>) => onChange({ ...r, links: { ...r.links, ...patch } });
  const setPic = (patch: NonNullable<ThemeRecord["picture"]>) => onChange({ ...r, picture: { ...r.picture, ...patch } });
  const toggleFx = (k: Effect) => onChange({ ...r, fx: e.fx.includes(k) ? e.fx.filter((x) => x !== k) : [...e.fx, k] });

  const activeGallery = useMemo(() => {
    const cur = JSON.stringify(minimal(r));
    return EDITOR.gallery.findIndex((g) => JSON.stringify(minimal(g.record)) === cur);
  }, [r]);

  return (
    <div className="ap">
      {/* ── Themes gallery ─────────────────────────────────────────────── */}
      <Section title="Themes" hint="Start from one. Every theme is made only of the settings below.">
        <div className="ap-gallery">
          {EDITOR.gallery.map((g, i) => (
            <button key={g.name} type="button" className={`ap-card${activeGallery === i ? " on" : ""}`} aria-pressed={activeGallery === i} onClick={() => onChange(JSON.parse(JSON.stringify(g.record)))} disabled={publishing}>
              <GallerySwatch record={g.record} />
              <span>{g.name}</span>
            </button>
          ))}
        </div>
      </Section>

      {b.details ? (
        <Section title="Theme details" hint={`The ${base} look's extra layout.`}>
          <Toggle label={`${base[0].toUpperCase()}${base.slice(1)} details`} on={e.details} onClick={() => set({ details: !e.details })} />
          {e.details ? (
            <div className="ap-tags">
              {DETAIL_TAGS[base as "terminal" | "amber"].map((tag) => <span key={tag} className="ap-tag">{tag}</span>)}
            </div>
          ) : null}
        </Section>
      ) : null}

      {/* ── Background ─────────────────────────────────────────────────── */}
      <Section title="Background">
        <Swatches value={e.bg} colors={EDITOR.backgrounds} onPick={(v) => set({ bg: v })} css={bgCss} />
      </Section>

      {/* ── Text ──────────────────────────────────────────────────────── */}
      <Section title="Text" hint={bgDark ? undefined : "On a dark background you can pick a neon colour."}>
        <Pills<TextChoice>
          value={e.text}
          onPick={(v) => set({ text: v })}
          options={[
            { value: "auto", node: <span style={{ fontWeight: 700 }}>Aa</span>, label: "Black or white" },
            ...(bgDark ? [
              { value: "green" as TextChoice, node: <Dot color={INK.green} />, label: "Green" },
              { value: "amber" as TextChoice, node: <Dot color={INK.amber} />, label: "Amber" },
            ] : []),
          ]}
        />
      </Section>

      {/* ── Font ──────────────────────────────────────────────────────── */}
      <Section title="Font">
        <Pills<FontName>
          value={e.font}
          onPick={(v) => set({ font: v })}
          options={(["inter", "lexend", "serif", "mono"] as FontName[]).map((f) => ({ value: f, label: { inter: "Inter", lexend: "Lexend", serif: "Serif", mono: "Mono" }[f], style: { fontFamily: FONTS[f].css } }))}
        />
      </Section>

      {/* ── Labels ────────────────────────────────────────────────────── */}
      <Section title="Labels">
        <Pills<LabelCase>
          value={e.labels}
          onPick={(v) => set({ labels: v })}
          options={[
            { value: "normal", label: "Normal", sample: "Telegram" },
            { value: "lower", label: "Lower", sample: "telegram" },
            { value: "upper", label: "Upper", sample: "TELEGRAM" },
          ]}
        />
      </Section>

      {/* ── Links ─────────────────────────────────────────────────────── */}
      <Section title="Links" hint="The rows for your accounts and links.">
        <Sub title="Style">
          <Pills<LinkStyle>
            value={e.style}
            onPick={(v) => setLink({ style: v })}
            options={[
              { value: "fill", label: "Fill" },
              { value: "soft", label: "Soft shadow" },
              { value: "outline", label: "Outline" },
              { value: "hard", label: "Hard shadow" },
            ]}
          />
        </Sub>
        <Sub title="Shape">
          <Pills<LinkShape>
            value={e.shape}
            onPick={(v) => setLink({ shape: v })}
            options={[
              { value: "round", label: "Round" },
              { value: "soft", label: "Soft" },
              { value: "square", label: "Square" },
              { value: "clipped", label: "Clipped" },
            ]}
          />
        </Sub>
        {e.style !== "outline" ? (
          <Sub title="Fill colour">
            <Swatches value={e.fill} colors={EDITOR.linkFills} onPick={(v) => setLink({ fill: v })} css={(c) => c} />
          </Sub>
        ) : null}
        <Sub title="Icons">
          <Pills<IconStyle>
            value={e.icons}
            onPick={(v) => setLink({ icons: v })}
            options={[
              { value: "colour", label: "Colour" },
              { value: "outline", label: "Outline" },
              { value: "none", label: "None" },
            ]}
          />
        </Sub>
      </Section>

      {/* ── Pay button ────────────────────────────────────────────────── */}
      <Section title="Pay button" hint="It takes its shape from your links.">
        <Swatches
          value={e.pay}
          colors={EDITOR.payColours}
          onPick={(v) => set({ pay: v })}
          css={(c) => (c === "text" ? "transparent" : c)}
          label={(c) => (c === "text" ? "Aa" : undefined)}
        />
      </Section>

      {/* ── Picture ───────────────────────────────────────────────────── */}
      <Section title="Picture">
        <Sub title="Shape">
          <Pills<PictureShape>
            value={e.picture}
            onPick={(v) => setPic({ shape: v })}
            options={[
              { value: "circle", label: "Circle" },
              { value: "rounded", label: "Rounded" },
              { value: "square", label: "Square" },
            ]}
          />
        </Sub>
        <Toggle label="White ring" on={e.ring} onClick={() => setPic({ ring: !e.ring })} />
      </Section>

      {/* ── Effects ───────────────────────────────────────────────────── */}
      <Section title="Effects">
        <div className="ap-toggles">
          <Toggle label="Wobbling borders" on={e.fx.includes("wobble")} onClick={() => toggleFx("wobble")} />
          <Toggle label="Scanlines" on={e.fx.includes("scanlines")} onClick={() => toggleFx("scanlines")} />
          {bgDark ? <Toggle label="Glow" on={e.fx.includes("glow")} onClick={() => toggleFx("glow")} /> : null}
        </div>
      </Section>

      {/* ── Save / Reset ──────────────────────────────────────────────── */}
      {result ? <p className={`ap-result${result.ok ? " ok" : " err"}`}>{result.msg}</p> : null}
      <div className="ap-actions">
        <button type="button" className="mg-btn mg-btn--accent" onClick={onSave} disabled={!canEdit || !dirty || publishing}>
          {publishing ? "Saving…" : "Save"}
        </button>
        <button type="button" className="mg-btn mg-btn--ghost" onClick={onReset} disabled={!dirty || publishing}>Reset</button>
      </div>
      {!canEdit ? <p className="ap-note">This handle is view-only on this device — import its key to publish.</p> : null}
    </div>
  );
}

// ── Building blocks ──────────────────────────────────────────────────────────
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

type PillOpt<V> = { value: V; label: string; node?: React.ReactNode; sample?: string; style?: React.CSSProperties };
function Pills<V extends string>({ value, options, onPick }: { value: V; options: PillOpt<V>[]; onPick: (v: V) => void }) {
  return (
    <div className="ap-pills">
      {options.map((o) => (
        <button key={o.value} type="button" className={`ap-pill${value === o.value ? " on" : ""}`} aria-pressed={value === o.value} onClick={() => onPick(o.value)} style={o.style}>
          {o.node}
          <span>{o.label}</span>
          {o.sample ? <span className="ap-pill-sample">{o.sample}</span> : null}
        </button>
      ))}
    </div>
  );
}

function Swatches({ value, colors, onPick, css, label }: { value: string; colors: readonly string[]; onPick: (v: string) => void; css: (c: string) => string; label?: (c: string) => string | undefined }) {
  return (
    <div className="ap-swatches">
      {colors.map((c) => {
        const on = value.toLowerCase() === c.toLowerCase();
        const txt = label?.(c);
        return (
          <button key={c} type="button" className={`ap-swatch${on ? " on" : ""}`} aria-pressed={on} aria-label={c} onClick={() => onPick(c)} style={{ background: css(c) }}>
            {txt ? <span className="ap-swatch-txt">{txt}</span> : null}
          </button>
        );
      })}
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

function Dot({ color }: { color: string }) {
  return <span style={{ width: 14, height: 14, borderRadius: "50%", background: color, display: "inline-block" }} />;
}

// A tiny preview of a gallery theme: its background with a link-fill chip.
function GallerySwatch({ record }: { record: ThemeRecord }) {
  const base = record.base ?? "nacho";
  const b = BASES[base];
  const bg = record.bg ?? b.bg;
  const fill = record.links?.fill ?? b.fill;
  const dark = luminance(bgOf(bg)) < 0.25;
  const accent = dark ? (record.text ?? b.text) : "auto";
  const chip = accent === "green" ? INK.green : accent === "amber" ? INK.amber : fill;
  return (
    <span className="ap-card-sw" style={{ background: bgCss(bg) }}>
      <span style={{ width: "58%", height: 10, borderRadius: 999, background: chip, boxShadow: dark ? "none" : "0 0 0 1px rgba(0,0,0,0.06)" }} />
    </span>
  );
}
