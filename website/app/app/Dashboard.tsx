"use client";

import { useEffect, useState } from "react";
import { discoverOwned } from "@/lib/fabric";
import { markHandlesSynced, getCachedVerify, setCachedVerify } from "./cache";
import PasskeyOffer from "./PasskeyOffer";
import type { WebSession } from "./types";

// Small orange seal, shown before a handle's verified-account count.
function Seal() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "0 0 14px" }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill="#E66C1A" transform="rotate(45 12 12)" />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Two-letter initials on the nacho blue-purple avatar (matches the app mockups).
const initials = (handle: string) =>
  (handle.split("@")[0].replace(/^@/, "").slice(0, 2) || "@").toLowerCase();
const AVATAR = "linear-gradient(160deg, #9BA7E4 0%, #7785D2 100%)";

const countVerified = (o: Record<string, { status?: string }>) =>
  Object.values(o).filter((x) => x.status === "verified").length;

export default function Dashboard({
  session,
  onSelect,
  onAccount,
  onAdd,
  onSessionChange,
  notice,
  onDismissNotice,
}: {
  session: WebSession;
  onSelect: (handle: string) => void;
  onAccount: () => void;
  onAdd: () => void;
  onSessionChange: (s: WebSession) => void;
  notice?: string | null;
  onDismissNotice?: () => void;
}) {
  const [refreshing, setRefreshing] = useState(false);
  // handle → verified-account count (undefined = not known yet).
  const [counts, setCounts] = useState<Record<string, number>>({});
  const { handles } = session;

  const canBuy = typeof session.xpub === "string";

  // Verified-account counts per handle: paint from cache instantly, then
  // revalidate each via the (server-cached) verifier in the background.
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
          /* leave the cached/absent value */
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [handles]);

  const refresh = async () => {
    if (!session.xpub) return;
    setRefreshing(true);
    try {
      const found = await discoverOwned(session.xpub);
      markHandlesSynced();
      const have = new Set(session.handles.map((h) => h.handle));
      const added = found.filter((h) => !have.has(h.handle));
      if (added.length) onSessionChange({ ...session, handles: [...session.handles, ...added] });
    } catch {
      /* keep the current list on failure */
    } finally {
      setRefreshing(false);
    }
  };

  const sub = (handle: string): string => {
    const c = counts[handle];
    if (c === undefined) return " "; // nbsp — avoid a flash before counts load
    if (c === 0) return "No verified accounts yet";
    return `${c} verified account${c === 1 ? "" : "s"}`;
  };

  return (
    <>
      {notice && (
        <div className="mg-nudge" style={{ background: "#e7f5ec", borderColor: "#c7e8d3" }}>
          <div style={{ flex: 1 }}>
            <p className="mg-nudge-body" style={{ color: "#197a43", margin: 0 }}>{notice}</p>
          </div>
          <button className="mg-link-btn" style={{ padding: 2 }} onClick={onDismissNotice} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      <PasskeyOffer session={session} onSessionChange={onSessionChange} variant="nudge" />

      <div className="mg-list-head">
        <h1 className="mg-page-title">Your keynames</h1>
        {canBuy && (
          <button className="mg-link-btn" onClick={refresh} disabled={refreshing}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </div>

      {handles.length === 0 ? (
        <div className="mg-card">
          <p className="mg-sub" style={{ margin: "0 0 16px" }}>
            You don&apos;t have any keynames yet. Get one — free with a verified X,
            Hacker News or Stacker News account, or $25 once.
          </p>
          {canBuy && (
            <button className="mg-btn mg-btn--primary" onClick={onAdd}>Get a keyname</button>
          )}
        </div>
      ) : (
        <div className="mg-list">
          {handles.map(({ handle }) => (
            <button key={handle} className="mg-row" onClick={() => onSelect(handle)} type="button">
              <div className="mg-avatar" style={{ background: AVATAR }}>{initials(handle)}</div>
              <div className="mg-row-main">
                <div className="mg-row-handle">{handle}</div>
                <div className="mg-row-sub">
                  {counts[handle] ? <Seal /> : null}
                  {sub(handle)}
                </div>
              </div>
              <svg className="mg-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          ))}
        </div>
      )}

      {canBuy && handles.length > 0 && (
        <button className="mg-btn mg-btn--ghost" style={{ marginTop: 12 }} onClick={onAdd}>
          + Get another keyname
        </button>
      )}

      <p className="mg-note">
        Changes are signed in this browser and show up in the nacho app too.
      </p>
    </>
  );
}
