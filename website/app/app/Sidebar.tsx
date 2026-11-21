"use client";

import { useEffect, useMemo, useState } from "react";
import { getCachedVerify, setCachedVerify } from "./cache";
import type { WebSession } from "./types";

const initials = (handle: string) =>
  (handle.split("@")[0].replace(/^@/, "").slice(0, 2) || "@").toLowerCase();
const AVATAR = "linear-gradient(160deg, #9BA7E4 0%, #7785D2 100%)";
const countVerified = (o: Record<string, { status?: string }>) =>
  Object.values(o).filter((x) => x.status === "verified").length;

function Seal() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "0 0 13px" }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Left column: the handle list (searchable) + "claim / buy" actions. Shared by
// the desktop sidebar and the mobile drawer.
export default function Sidebar({
  session,
  selected,
  onSelect,
  onClaimFree,
  onShop,
}: {
  session: WebSession;
  selected: string | null;
  onSelect: (handle: string) => void;
  onClaimFree: () => void;
  onShop: () => void;
}) {
  const { handles } = session;
  const canBuy = typeof session.xpub === "string";
  const [q, setQ] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});

  // Verified-account counts per handle: cache first, then revalidate.
  useEffect(() => {
    let active = true;
    const seed: Record<string, number> = {};
    for (const { handle } of handles) {
      const c = getCachedVerify(handle);
      if (c) seed[handle] = countVerified(c.outcomes);
    }
    if (Object.keys(seed).length) setCounts((p) => ({ ...seed, ...p }));
    (async () => {
      for (const { handle } of handles) {
        try {
          const r = await fetch(`/api/verify?handle=${encodeURIComponent(handle)}`);
          const d = (await r.json()) as { outcomes?: Record<string, { status?: string }> };
          if (!active) return;
          const outcomes = d.outcomes ?? {};
          setCachedVerify(handle, outcomes);
          setCounts((p) => ({ ...p, [handle]: countVerified(outcomes) }));
        } catch {
          /* keep cached */
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [handles]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return ql ? handles.filter((h) => h.handle.toLowerCase().includes(ql)) : handles;
  }, [handles, q]);

  const sub = (handle: string) => {
    const c = counts[handle];
    if (c === undefined) return null;
    return (
      <span className="mg-side-item-sub">
        {c > 0 ? <Seal /> : null}
        {c > 0 ? `${c} verified` : "No verified accounts"}
      </span>
    );
  };

  return (
    <>
      <div className="mg-side-head">
        <span className="mg-side-title">Your handles</span>
        <span className="mg-side-count">{handles.length}</span>
      </div>

      {handles.length > 4 && (
        <div className="mg-side-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9b9284" strokeWidth="2" strokeLinecap="round" style={{ flex: "0 0 16px" }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search handles"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
      )}

      {handles.length === 0 ? (
        <p className="mg-side-empty">No handles yet.</p>
      ) : (
        <div className="mg-side-list">
          {filtered.map(({ handle }) => (
            <button
              key={handle}
              type="button"
              className={`mg-side-item${selected === handle ? " on" : ""}`}
              onClick={() => onSelect(handle)}
            >
              <span className="mg-side-av" style={{ background: AVATAR }}>{initials(handle)}</span>
              <span className="mg-side-item-main">
                <span className="mg-side-item-name">{handle}</span>
                {sub(handle)}
              </span>
            </button>
          ))}
          {filtered.length === 0 && <p className="mg-side-empty">No match.</p>}
        </div>
      )}

      {canBuy && (
        <div className="mg-side-actions">
          <button className="mg-btn mg-btn--white" onClick={onClaimFree}>Claim a free handle</button>
          <button className="mg-btn mg-btn--plain" onClick={onShop}>Buy a handle</button>
        </div>
      )}
    </>
  );
}
