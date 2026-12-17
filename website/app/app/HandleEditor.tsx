"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { prvFromPath } from "@/lib/keys";
import { resolveEditable, publishRecords, type EditableRecord } from "@/lib/fabric";
import { nextSeq } from "@/lib/recordEdit";
import { recordMeta, recordGroup, glyphBackground, displayValue } from "@/lib/records";
import { Icon } from "@/lib/icons";
import { isProvableKey } from "@/lib/prove/platforms";
import { proofUrl } from "@/lib/prove/check";
import { getCachedRecords, setCachedRecords, getCachedVerify, setCachedVerify, getCachedCert } from "./cache";
import { base64ToBytes } from "@/lib/keystore-format";
import ProveSheet from "./ProveSheet";
import CertificateView from "./CertificateView";
import { pendingRecordsFor, clearPendingRecords } from "./pendingRecords";
import Appearance from "./Appearance";
import { KeynameAvatar } from "../KeynameAvatar";
import LivePreview from "./LivePreview";
import { parseThemeValue, serializeTint, tintDefault, type TintRecord } from "@/lib/theme/tint";
import type { WebSession, HandleEntry, PreviewRec } from "./types";

// The theme lives in a txt:theme record. It's managed by the Appearance tab, not
// shown among the editable rows, and re-attached on publish.
const THEME_KEY = "theme";
function splitTheme(records: EditableRecord[]): { theme: TintRecord | null; rest: EditableRecord[] } {
  let theme: TintRecord | null = null;
  const rest: EditableRecord[] = [];
  for (const rec of records) {
    if (rec.type === "txt" && rec.key === THEME_KEY) {
      theme = parseThemeValue(rec.value[0]);
      continue;
    }
    rest.push(rec);
  }
  return { theme, rest };
}
// A tint worth publishing (not the Default: strength off and no icon tinting).
function themeRecordValue(theme: TintRecord | null): string | null {
  if (!theme || (theme.strength <= 0 && !theme.tintIcons)) return null;
  return serializeTint(theme);
}
const themeKey = (t: TintRecord | null) => (t ? serializeTint(t) : "");

// One editable row = a single (type, key, value). Multi-value records flatten to
// one row per value on load and regroup by (type,key) on publish, so nothing is
// dropped and the common single-value case stays simple.
type Row = {
  id: number;
  type: "txt" | "addr";
  key: string;
  value: string;
  proof?: string[]; // extra SIP-7 values beyond the account (e.g. ["tweet:123"])
  verified?: boolean; // proof confirmed this session
  custom?: boolean; // show editable type/key inputs (arbitrary record)
};

let rid = 0;
const mk = (
  type: Row["type"],
  key: string,
  value: string,
  extra: Partial<Row> = {},
): Row => ({ id: rid++, type, key, value, ...extra });

function toRows(records: EditableRecord[]): Row[] {
  const rows: Row[] = [];
  for (const r of records) {
    // A provable record is ONE row: value[0] is the account, value[1..] is the
    // attached proof (tweet:/id:/notary:). Keep the proof attached, never as a
    // separate editable row. `verified` reflects that a proof is present.
    if (isProvableKey(r.key)) {
      const proof = r.value.slice(1);
      rows.push(mk(r.type, r.key, r.value[0] ?? "", { proof, verified: proof.length > 0 }));
      continue;
    }
    if (r.value.length === 0) rows.push(mk(r.type, r.key, ""));
    for (const v of r.value) rows.push(mk(r.type, r.key, v));
  }
  return rows;
}

// Flag provable rows as verified from an outcomes map (recordId → outcome),
// matching on the current value so an edited row never shows a stale seal.
function applyVerify(rows: Row[], outcomes: Record<string, { status?: string }>): Row[] {
  return rows.map((row) => {
    if (!isProvableKey(row.key)) return row;
    const o = outcomes[`${row.type}:${row.key}:${row.value}`];
    if (!o) return row; // no verdict this round — keep current state
    return { ...row, verified: o.status === "verified" };
  });
}

function toRecords(rows: Row[]): EditableRecord[] {
  const out: EditableRecord[] = [];
  const index = new Map<string, EditableRecord>();
  for (const row of rows) {
    const key = row.key.trim();
    const value = row.value.trim();
    if (!key || !value) continue;
    // Proof-bearing rows publish [account, ...proof] as their own record — never
    // merged with another row sharing the key.
    if (row.proof && row.proof.length) {
      out.push({ type: row.type, key, value: [value, ...row.proof] });
      continue;
    }
    const k = `${row.type}:${key}`;
    let rec = index.get(k);
    if (!rec) {
      rec = { type: row.type, key, value: [] };
      index.set(k, rec);
      out.push(rec);
    }
    rec.value.push(value);
  }
  return out;
}

// Curated catalog for "Add record", grouped the way the app presents them.
type AddItem = { type: "txt" | "addr"; key: string };
const CATALOG: { title: string; items: AddItem[] }[] = [
  {
    title: "Social & links",
    items: [
      { type: "txt", key: "x" },
      { type: "txt", key: "github" },
      { type: "txt", key: "hackernews" },
      { type: "txt", key: "stackernews" },
      { type: "txt", key: "telegram" },
      { type: "txt", key: "instagram" },
      { type: "txt", key: "mastodon" },
      { type: "txt", key: "bluesky" },
      { type: "addr", key: "nostr" },
      { type: "txt", key: "discord" },
      { type: "txt", key: "website" },
      { type: "txt", key: "email" },
    ],
  },
  {
    title: "Payments",
    items: [
      { type: "addr", key: "btc" },
      { type: "addr", key: "ln" },
      { type: "addr", key: "sp" },
      { type: "addr", key: "liquid" },
      { type: "addr", key: "ark" },
    ],
  },
  {
    title: "Keys",
    items: [
      { type: "addr", key: "pgp" },
      { type: "addr", key: "ssh" },
      { type: "addr", key: "age" },
      { type: "addr", key: "did" },
    ],
  },
  {
    title: "Other",
    items: [{ type: "txt", key: "note" }],
  },
];

type RecGroup = { id: string; title: string; seal?: boolean; hint?: string; rows: Row[] };

function Glyph({ type, recKey, size = 40 }: { type: string; recKey: string; size?: number }) {
  const meta = recordMeta(type, recKey);
  // Hacker News uses a neutral "HN" monogram tile (per the mockups), not the
  // orange Y-Combinator mark.
  if (meta.icon === "hackernews") {
    return (
      <span
        className="mg-glyph"
        style={{ width: size, height: size, background: "#e8e8ec", color: "#1c1917", fontSize: Math.round(size * 0.35), fontWeight: 700 }}
        aria-hidden="true"
      >
        HN
      </span>
    );
  }
  return (
    <span
      className="mg-glyph"
      style={{ width: size, height: size, background: glyphBackground(meta) }}
      aria-hidden="true"
    >
      <Icon name={meta.icon} size={Math.round(size * 0.52)} />
    </span>
  );
}

export default function HandleEditor({
  session,
  entry,
  onBack,
  hasList = true,
  onProvingChange,
}: {
  session: WebSession;
  entry: HandleEntry;
  onBack: () => void;
  // Whether a keynames list exists to go back to (the mobile drawer). False when
  // there's only one keyname, so the back/burger control is hidden.
  hasList?: boolean;
  // Reports when the verify flow takes over, so the shell can drop the sidebar
  // and let the verify screen be a full-width takeover (matching the board).
  onProvingChange?: (on: boolean) => void;
}) {
  const handle = entry.handle;
  // Editable when we can sign: an imported key, or a derived path under the
  // session seed. A manifest-imported handle (pubkey only) is view-only.
  const canEdit = !!entry.privkey || (!!session.xprv && !!entry.path);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [baseSeq, setBaseSeq] = useState(0);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false); // read inside async revalidation without stale closure
  const [tab, setTab] = useState<"records" | "appearance" | "certificate">("records");
  // Which record row is expanded (tap-to-edit): its value field + actions show
  // inline, so the collapsed rows stay clean and compact.
  const [openRec, setOpenRec] = useState<number | null>(null);
  // The section the open row was opened in. While a row is open we keep it here
  // even if editing clears its `verified` flag — otherwise it would jump sections
  // (verified → other) on the first keystroke, re-parenting the DOM node, which
  // remounts the row and drops focus mid-edit.
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false); // mobile: preview in a sheet
  const [theme, setTheme] = useState<TintRecord | null>(null);
  const loadedThemeRef = useRef<TintRecord | null>(null); // for Reset + dirty check
  const [adding, setAdding] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [proving, setProving] = useState<{ rowId: number; key: string; account: string } | null>(null);
  // Tell the shell whether the verify takeover is up (drops the sidebar). Report
  // false on unmount so switching keyname/view never leaves the sidebar hidden.
  useEffect(() => { onProvingChange?.(!!proving); }, [proving, onProvingChange]);
  useEffect(() => () => { onProvingChange?.(false); }, [onProvingChange]);
  const [shared, setShared] = useState(false);
  // Advanced: reveal this keyname's own secret key (derived from the seed, or the
  // imported per-keyname key). Auto-hidden when leaving the Records tab.
  const [showAdv, setShowAdv] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [secretCopied, setSecretCopied] = useState(false);

  const revealSecret = (): string => {
    try {
      return entry.privkey ?? prvFromPath(session.xprv!, entry.path!);
    } catch {
      return "";
    }
  };
  const copySecret = async () => {
    const k = revealSecret();
    if (!k) return;
    try {
      await navigator.clipboard.writeText(k);
      setSecretCopied(true);
      setTimeout(() => setSecretCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const share = async () => {
    // Handles are URL-path-safe ([a-z0-9._-]+@[a-z0-9._-]+); keep the "@"
    // literal rather than letting it become %40.
    const url = `${location.origin}/${handle}`;
    try {
      if (navigator.share) await navigator.share({ title: handle, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 1800);
      }
    } catch {
      /* cancelled / blocked */
    }
  };

  // Stale-while-revalidate: paint instantly from the local cache, then refresh
  // from the network in the background. No spinner on reopen; edits in progress
  // (dirtyRef) are never clobbered by a background refresh.
  useEffect(() => {
    let active = true;

    const cachedR = getCachedRecords(handle);
    const cachedV = getCachedVerify(handle);
    if (cachedR) {
      const { theme: th, rest } = splitTheme(cachedR.records);
      let rows = toRows(rest);
      if (cachedV) rows = applyVerify(rows, cachedV.outcomes);
      setRows(rows);
      setTheme(th);
      loadedThemeRef.current = th;
      setBaseSeq(cachedR.seq);
      setLoading(false);
    }

    (async () => {
      // Records (anchor-verified) → cache + apply unless the user is editing.
      try {
        const res = await resolveEditable(handle);
        if (active && res) {
          setCachedRecords(handle, res.records, res.seq);
          if (!dirtyRef.current) {
            const { theme: th, rest } = splitTheme(res.records);
            let rows = toRows(rest);
            if (cachedV) rows = applyVerify(rows, cachedV.outcomes); // keep seals while re-verifying
            setRows(rows);
            setTheme(th);
            loadedThemeRef.current = th;
            setBaseSeq(res.seq);
          }
        } else if (active && !res && !cachedR) {
          setLoadError(
            "Couldn't resolve this keyname. It may not have a certificate yet, or the relays are unreachable.",
          );
        }
      } catch {
        if (active && !cachedR) setLoadError("Couldn't load this keyname's records.");
      } finally {
        if (active) setLoading(false);
      }

      // Verification (authoritative) → cache + apply. Verified state isn't stored
      // in the record, so this is how a website/HN/mastodon proof shows its seal.
      try {
        const r = await fetch(`/api/verify?handle=${encodeURIComponent(handle)}`);
        const d = (await r.json()) as { outcomes?: Record<string, { status?: string }> };
        if (!active) return;
        const outcomes = d?.outcomes ?? {};
        setCachedVerify(handle, outcomes);
        if (!dirtyRef.current) setRows((rs) => applyVerify(rs, outcomes));
      } catch {
        /* keep cached verify */
      }
    })();

    return () => {
      active = false;
    };
  }, [handle]);

  // Pre-fill records proven during a free claim. Once the name is live (resolved,
  // editable), inject each stashed account as an unsaved row — a verified one for
  // X (the tweet proof rides along) — so the user publishes it in a tap. Kept
  // non-destructive: the stash clears only on a successful publish.
  const prefilledRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading || loadError || !canEdit || prefilledRef.current === handle) return;
    prefilledRef.current = handle;
    const pend = pendingRecordsFor(handle);
    if (!pend.length) return;
    setRows((rs) => {
      const have = new Set(rs.map((r) => r.key));
      const fresh = pend.filter((p) => !have.has(p.key));
      if (!fresh.length) return rs;
      return [...rs, ...toRows(fresh.map((p) => ({ type: p.type, key: p.key, value: p.value })))];
    });
    setDirty(true);
    dirtyRef.current = true;
  }, [handle, loading, loadError, canEdit]);

  const touched = () => {
    setDirty(true);
    dirtyRef.current = true;
    setResult(null);
  };
  const patch = (id: number, p: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
    touched();
  };
  const remove = (id: number) => {
    setRows((rs) => rs.filter((r) => r.id !== id));
    touched();
  };
  // The live-preview column reads the current (possibly unsaved) rows + theme.
  const previewRecs: PreviewRec[] = rows.map((r) => ({ type: r.type, key: r.key, value: r.value, verified: !!r.verified }));

  const themeDirty = themeKey(theme) !== themeKey(loadedThemeRef.current);
  const changeTheme = (next: TintRecord) => {
    setTheme(next);
    touched();
  };
  const resetTheme = () => {
    setTheme(loadedThemeRef.current);
    setResult(null);
  };

  // Close the add-record modal on Escape.
  useEffect(() => {
    if (!adding) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAdding(false);
        setAddQuery("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [adding]);

  // Never leave the secret key revealed behind another tab.
  useEffect(() => {
    if (tab !== "records") setShowSecret(false);
  }, [tab]);

  // Close the mobile preview sheet on Escape.
  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPreviewOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewOpen]);

  const openAdd = () => {
    setAddQuery("");
    setAdding(true);
  };
  const closeAdd = () => {
    setAdding(false);
    setAddQuery("");
  };
  const addItem = (item: AddItem) => {
    setRows((rs) => [...rs, mk(item.type, item.key, "")]);
    closeAdd();
    touched();
  };
  const addCustom = () => {
    setRows((rs) => [...rs, mk("txt", "", "", { custom: true })]);
    closeAdd();
    touched();
  };

  const publish = async () => {
    if (!canEdit) return; // view-only handle — no signing key on this device
    setResult(null);
    setPublishing(true);
    try {
      const records = toRecords(rows);
      // Re-attach the theme (managed by the Appearance tab) so publishing records
      // never drops it; a default/empty theme is omitted, which clears it.
      const themeVal = themeRecordValue(theme);
      if (themeVal) records.push({ type: "txt", key: THEME_KEY, value: [themeVal] });
      const seq = nextSeq(baseSeq);
      // Imported handle → its raw key; derived handle → derive from the seed.
      const secretKey = entry.privkey ?? prvFromPath(session.xprv!, entry.path!);
      // A locally-imported certificate (Replace certificate) lets a freshly
      // claimed keyname publish before its cert reaches the relay.
      const certB64 = getCachedCert(handle);
      const fallbackCert = certB64 ? base64ToBytes(certB64) : undefined;
      await publishRecords(handle, records, seq, secretKey, fallbackCert);
      setBaseSeq(seq);
      setDirty(false);
      dirtyRef.current = false;
      loadedThemeRef.current = theme;
      clearPendingRecords(handle); // the claim pre-fill (if any) is now published
      // Our publish is now the freshest copy — cache it so a reopen is instant.
      setCachedRecords(handle, records, seq);
      setResult({ ok: true, msg: "Published. Your changes are live on the network." });
    } catch (e) {
      const m = String((e as { message?: unknown })?.message ?? e);
      setResult({
        ok: false,
        msg: /cert|export|not found/i.test(m)
          ? "Couldn't publish — this keyname may not have a certificate yet. Open it in the app once to finish setup."
          : "Publish failed. Check your connection and try again.",
      });
    } finally {
      setPublishing(false);
    }
  };

  // Group rows the way the public page does: Verified accounts (proof present),
  // Other links (not yet), then Payments, Keys, Other records. A record moves from Other
  // to Verified when verification succeeds.
  // Which section a row lands in (links split verified/other); the open row is
  // pinned to the section it was opened in (see openGroupId) so editing doesn't
  // yank it between sections mid-keystroke.
  const sectionIdOf = (r: Row): string => {
    const g = recordGroup(r.key, recordMeta(r.type, r.key));
    return g === "link" ? (r.verified ? "verified" : "other") : g;
  };
  const grouped = useMemo<RecGroup[]>(() => {
    const sec = (r: Row) => (r.id === openRec && openGroupId ? openGroupId : sectionIdOf(r));
    const defs: RecGroup[] = [
      { id: "verified", title: "Verified accounts", seal: true, hint: `nacho checked that ${handle} controls each of these. Visitors see the seal and can open the proof.`, rows: rows.filter((r) => sec(r) === "verified") },
      { id: "other", title: "Other links", hint: "Not verified yet. Verify the ones you can and they move up.", rows: rows.filter((r) => sec(r) === "other") },
      { id: "pay", title: "Payments", rows: rows.filter((r) => sec(r) === "pay") },
      { id: "key", title: "Keys", rows: rows.filter((r) => sec(r) === "key") },
      { id: "note", title: "Other records", rows: rows.filter((r) => sec(r) === "note") },
    ];
    return defs.filter((g) => g.rows.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, handle, openRec, openGroupId]);

  const renderRow = (row: Row) => {
    if (row.custom) {
      return (
        <div key={row.id} className="mg-rec mg-rec--custom">
          <div className="mg-rec-custom-head">
            <select
              className="mg-edit-type"
              value={row.type}
              onChange={(e) => patch(row.id, { type: e.target.value as Row["type"] })}
              disabled={publishing}
              aria-label="Record type"
            >
              <option value="txt">txt</option>
              <option value="addr">addr</option>
            </select>
            <input
              className="mg-edit-key"
              value={row.key}
              onChange={(e) => patch(row.id, { key: e.target.value.trim() })}
              placeholder="key"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={publishing}
            />
            <button
              className="mg-edit-del"
              onClick={() => remove(row.id)}
              disabled={publishing}
              aria-label="Remove record"
              type="button"
            >
              ✕
            </button>
          </div>
          <input
            className="mg-rec-value"
            value={row.value}
            onChange={(e) => patch(row.id, { value: e.target.value })}
            placeholder="value"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={publishing}
          />
        </div>
      );
    }
    const meta = recordMeta(row.type, row.key);
    const provable = isProvableKey(row.key);
    const hasVal = row.value.trim().length > 0;
    const open = openRec === row.id;
    const seal = provable && hasVal && row.verified;
    return (
      <div key={row.id} className={`mg-rec-wrap${open ? " is-open" : ""}`}>
        {/* The whole row toggles open; the Verify pill stops it (its own action). */}
        <button type="button" className="mg-rec mg-rec--row" aria-expanded={open} onClick={() => { if (open) { setOpenRec(null); setOpenGroupId(null); } else { setOpenRec(row.id); setOpenGroupId(sectionIdOf(row)); } }}>
          <Glyph type={row.type} recKey={row.key} />
          <span className="mg-rec-name">{meta.label}</span>
          <span className="mg-rec-value">{displayValue(row.key, row.value) || <span className="mg-rec-unset">Not set</span>}</span>
          {seal ? (
            <span className="mg-rec-seal" aria-label="Verified">
              <svg width="18" height="18" viewBox="3 3 18 18" aria-hidden="true">
                <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" />
                <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" />
                <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          ) : provable && hasVal && canEdit ? (
            <span className="mg-verify-pill" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setProving({ rowId: row.id, key: row.key, account: row.value }); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setProving({ rowId: row.id, key: row.key, account: row.value }); } }}>
              Verify
            </span>
          ) : null}
          <span className="mg-rec-chev" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
          </span>
        </button>
        {open && (
          <div className="mg-rec-panel">
            <input
              className="mg-rec-panel-input"
              value={displayValue(row.key, row.value)}
              onChange={(e) => patch(row.id, { value: e.target.value, verified: false, proof: undefined })}
              placeholder={row.key === "note" ? "Write a short note…" : "value"}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              readOnly={!canEdit}
              disabled={publishing}
              aria-label={`${meta.label} value`}
            />
            <div className="mg-rec-panel-actions">
              {seal ? (
                <a className="mg-rec-act" href={proofUrl(row.key, row.value, row.proof) ?? "#"} target="_blank" rel="noopener noreferrer">
                  View proof
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
                </a>
              ) : provable && hasVal && canEdit ? (
                <button className="mg-rec-act" type="button" onClick={() => setProving({ rowId: row.id, key: row.key, account: row.value })} disabled={publishing}>Verify account</button>
              ) : <span />}
              {canEdit ? (
                <button className="mg-rec-act mg-rec-act--del" type="button" onClick={() => { remove(row.id); setOpenRec(null); setOpenGroupId(null); }} disabled={publishing}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3" /></svg>
                  Delete
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Prove flow takes over the view; returns the record's SIP-7 values.
  if (proving) {
    return (
      <ProveSheet
        handle={handle}
        platformId={proving.key}
        initialAccount={proving.account}
        onCancel={() => setProving(null)}
        onDone={(values, verified) => {
          patch(proving.rowId, {
            value: values[0] ?? "",
            proof: values.slice(1),
            verified,
          });
          setProving(null);
        }}
      />
    );
  }

  return (
    <div className="mg-ws">
      <header className="mg-ws-head">
        {hasList && (
          <button className="mg-burger" onClick={onBack} aria-label="Your keynames" type="button">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        )}
        <span className="mg-ws-av" aria-hidden="true"><KeynameAvatar name={handle} size={48} /></span>
        <div className="mg-ws-head-main">
          <h1 className="mg-page-title mg-ws-name">{handle}</h1>
          {canEdit ? (
            <p className={`mg-ws-status${dirty ? " is-dirty" : ""}`} role="status">
              <span className="mg-ws-dot" aria-hidden="true" />
              {dirty ? "Unpublished changes" : "Live"}
            </p>
          ) : null}
        </div>
        <div className="mg-ws-head-actions">
          {canEdit && dirty ? (
            <button className="mg-pill mg-pill--dark" type="button" onClick={publish} disabled={publishing}>
              {publishing ? <span className="mg-spin" /> : null}
              {publishing ? "Publishing…" : "Publish changes"}
            </button>
          ) : null}
          <a className="mg-pill mg-pill--white mg-viewpage" href={`/${handle}?fresh=1`} target="_blank" rel="noopener noreferrer">
            View page
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
          </a>
          <button className="mg-pill mg-pill--white" type="button" onClick={share}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M8 8l4-4 4 4" /><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" /></svg>
            {shared ? "Copied" : "Share"}
          </button>
        </div>
      </header>

      <div className="mg-tabrow">
        <nav className="mg-tabs" role="tablist" aria-label="Edit keyname">
          <button type="button" role="tab" aria-selected={tab === "records"} className={`mg-tab${tab === "records" ? " on" : ""}`} onClick={() => setTab("records")}>
            Records
          </button>
          <button type="button" role="tab" aria-selected={tab === "appearance"} className={`mg-tab${tab === "appearance" ? " on" : ""}`} onClick={() => setTab("appearance")}>
            Appearance
          </button>
        </nav>
        {/* Certificate is a rare, advanced action — kept reachable but off the
            two primary tabs, per the new design. */}
        <button type="button" role="tab" aria-selected={tab === "certificate"} className={`mg-cert-link${tab === "certificate" ? " on" : ""}`} onClick={() => setTab("certificate")}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z" /><path d="M9.5 12l1.8 1.8 3.2-3.6" /></svg>
          Certificate
        </button>
      </div>

      {tab === "certificate" ? (
        <div className="mg-view" key="certificate">
          <CertificateView handle={handle} />
        </div>
      ) : (
      <div className="mg-cols">
        <main className="mg-ws-editor">
          <div className="mg-view" key={tab}>
          {loading ? (
            <div className="mg-card"><span className="mg-spin" /> Loading…</div>
          ) : loadError ? (
            <div className="mg-card"><p className="mg-sub" style={{ margin: 0 }}>{loadError}</p></div>
          ) : tab === "appearance" ? (
            <Appearance
              value={theme ?? tintDefault()}
              handle={handle}
              onChange={changeTheme}
              onReset={resetTheme}
              dirty={themeDirty}
              publishing={publishing}
              canEdit={canEdit}
              result={result}
            />
          ) : (
            <>
              {!canEdit ? (
                <div className="mg-card">
                  <p className="mg-sub" style={{ margin: 0 }}>
                    View only — this device doesn&apos;t have the key for {handle}. To
                    edit and publish here, import its secret key (in the app: the
                    keyname → Show secret key).
                  </p>
                </div>
              ) : (
                <div className="mg-ws-editor-head">
                  <h2 className="mg-ws-editor-title">Records</h2>
                  <button className="mg-add-record" type="button" onClick={openAdd} aria-label="Add a record">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                    Add record
                  </button>
                </div>
              )}

              {grouped.length === 0 && !adding ? (
                <p className="mg-note" style={{ margin: "0 2px 14px" }}>
                  No records yet. Add a social account, an address, or a note below.
                </p>
              ) : (
                grouped.map((g) => (
                  <section key={g.id} className="mg-rec-sec">
                    <div className="mg-rec-head">
                      <h3 className="mg-rec-h">{g.title}</h3>
                    </div>
                    <div className="mg-rec-group">{g.rows.map(renderRow)}</div>
                    {g.hint ? <p className="mg-rec-cap">{g.hint}</p> : null}
                  </section>
                ))
              )}

              {result ? <p className={result.ok ? "mg-ok-note" : "mg-err"}>{result.msg}</p> : null}

              {canEdit && (
                <section className="mg-rec-sec" style={{ marginTop: 16 }}>
                  <button type="button" onClick={() => setShowAdv((v) => !v)} aria-expanded={showAdv} style={{ minHeight: 36, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 13.5, color: "#9a9aa4", cursor: "pointer" }}>
                    Advanced {showAdv ? "▾" : "▸"}
                  </button>
                  {showAdv && (
                    <div className="mg-card" style={{ marginTop: 10 }}>
                      <p className="mg-section-label" style={{ margin: "0 0 6px" }}>Secret key</p>
                      <p className="mg-sub" style={{ marginTop: 0 }}>
                        The key that controls <b>{handle}</b>. Anyone who has it controls this keyname — treat it like your recovery phrase and never share it.
                      </p>
                      {showSecret ? (
                        <>
                          <div className="mg-reveal">{revealSecret()}</div>
                          <div className="mg-phrase-actions">
                            <button className="mg-btn mg-btn--ghost" type="button" onClick={copySecret}>{secretCopied ? "Copied" : "Copy"}</button>
                            <button className="mg-btn mg-btn--ghost" type="button" onClick={() => setShowSecret(false)}>Hide</button>
                          </div>
                        </>
                      ) : (
                        <button className="mg-btn mg-btn--primary" type="button" onClick={() => setShowSecret(true)}>Reveal secret key</button>
                      )}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
          </div>
        </main>

        <aside className="mg-ws-prev">
          <div className="mg-prev-head">
            <h2 className="mg-prev-h">Preview</h2>
            <a className="mg-viewpage-link" href={`/${handle}?fresh=1`} target="_blank" rel="noopener noreferrer">
              View page
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
            </a>
          </div>
          <LivePreview handle={handle} recs={previewRecs} theme={theme} />
        </aside>
      </div>
      )}

      {/* Mobile: the preview column is hidden — a floating button opens it in a sheet. */}
      {tab !== "certificate" && (
        <button type="button" className="mg-prev-fab" onClick={() => setPreviewOpen(true)} aria-label="Show live preview">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
          Preview
        </button>
      )}

      {previewOpen && (
        <>
          <div className="mg-prev-scrim" onClick={() => setPreviewOpen(false)} />
          <div className="mg-prev-sheet" role="dialog" aria-modal="true" aria-label="Live preview">
            <div className="mg-prev-sheet-head">
              <h2 className="mg-prev-h">Live preview</h2>
              <div style={{ display: "flex", gap: 8 }}>
                <a className="mg-pill-icon" href={`/${handle}?fresh=1`} target="_blank" rel="noopener noreferrer" aria-label="View page" title="View page">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
                </a>
                <button type="button" className="mg-pill-icon" onClick={() => setPreviewOpen(false)} aria-label="Close preview">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            </div>
            <div className="mg-prev-sheet-body">
              <LivePreview handle={handle} recs={previewRecs} theme={theme} />
            </div>
          </div>
        </>
      )}

      {adding && (() => {
        const ql = addQuery.trim().toLowerCase();
        const cats = CATALOG.map((c) => ({
          title: c.title,
          items: c.items.filter((it) => {
            if (!ql) return true;
            return (
              recordMeta(it.type, it.key).label.toLowerCase().includes(ql) ||
              it.key.toLowerCase().includes(ql)
            );
          }),
        })).filter((c) => c.items.length > 0);
        return (
          <>
            <div className="mg-add-scrim" onClick={closeAdd} />
            <div className="mg-add-panel" role="dialog" aria-modal="true" aria-label="Add a record">
              <div className="mg-add-top">
                <div className="mg-add-head">
                  <h2 className="mg-add-title">Add a record</h2>
                  <button className="mg-add-close" onClick={closeAdd} aria-label="Close" type="button">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </div>
                <div className="mg-add-search">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9a9aa4" strokeWidth="2" strokeLinecap="round" style={{ flex: "0 0 18px" }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                  <input
                    value={addQuery}
                    onChange={(e) => setAddQuery(e.target.value)}
                    placeholder="Search X, Lightning, PGP…"
                    autoFocus
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                </div>
              </div>
              <div className="mg-add-body">
                {cats.length === 0 ? (
                  <p className="mg-add-empty">No records match “{addQuery.trim()}”.</p>
                ) : (
                  cats.map((cat) => (
                    <div key={cat.title} className="mg-add-sec">
                      <p className="mg-add-sec-title">{cat.title}</p>
                      <div className="mg-add-grid">
                        {cat.items.map((it) => (
                          <button key={`${it.type}:${it.key}`} type="button" className="mg-add-item" onClick={() => addItem(it)}>
                            <Glyph type={it.type} recKey={it.key} size={32} />
                            <span className="mg-add-item-label">{recordMeta(it.type, it.key).label}</span>
                            {isProvableKey(it.key) && (
                              <svg width="15" height="15" viewBox="0 0 24 24" aria-label="Can be verified" style={{ flex: "0 0 15px" }}>
                                <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" />
                                <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" />
                                <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="mg-add-foot">
                <span className="mg-add-legend">
                  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" />
                    <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" />
                    <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Can be verified
                </span>
                <button className="mg-btn mg-btn--white mg-btn--sm" style={{ width: "auto" }} type="button" onClick={addCustom}>
                  Custom record
                </button>
              </div>
            </div>
          </>
        );
      })()}
    </div>
  );
}
