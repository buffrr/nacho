"use client";

import { useEffect, useRef, useState } from "react";
import "./manage.css";
import SignIn from "./SignIn";
import Sidebar from "./Sidebar";
import LivePreview from "./LivePreview";
import PasskeyOffer from "./PasskeyOffer";
import HandleEditor from "./HandleEditor";
import AccountView from "./AccountView";
import AddHandleSheet from "./AddHandleSheet";
import ClaimFreeView from "./ClaimFreeView";
import ShopView from "./ShopView";
import RedeemView from "./RedeemView";
import { loadSession, saveSession, clearSession } from "./sessionStore";
import { clearCache, getHandlesSyncedAt, markHandlesSynced, HANDLES_TTL_MS } from "./cache";
import { getPending, setPending, redeemPending } from "./pendingClaims";
import { discoverOwned } from "@/lib/fabric";
import { Logo } from "../Logo";
import type { ThemeRecord } from "@/lib/theme/theme";
import type { WebSession, PreviewRec } from "./types";

type View = "dashboard" | "account" | "add" | "claimFree" | "shop" | "redeem";

export default function AppPage() {
  const [session, setSession] = useState<WebSession | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [view, setView] = useState<View>("dashboard");
  const [claimNotice, setClaimNotice] = useState<string | null>(null);
  // A deep-link intent from the marketing pages, pending a session.
  const [intent, setIntent] = useState<null | "claim" | "shop">(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [previewRecs, setPreviewRecs] = useState<PreviewRec[]>([]);
  const [previewTheme, setPreviewTheme] = useState<ThemeRecord | null>(null);
  const revalidated = useRef(false);

  const sessionRef = useRef<WebSession | null>(null);
  sessionRef.current = session;

  const update = (s: WebSession) => {
    saveSession(s);
    setSession(s);
  };

  // Add handles we don't already have (never drop local ones — a freshly
  // claimed/imported handle may not be discoverable yet).
  const mergeHandles = (incoming: WebSession["handles"]) => {
    const cur = sessionRef.current;
    if (!cur) return;
    const have = new Set(cur.handles.map((h) => h.handle));
    const added = incoming.filter((h) => !have.has(h.handle));
    if (added.length) update({ ...cur, handles: [...cur.handles, ...added] });
  };

  useEffect(() => {
    const restored = loadSession();
    setSession(restored);
    setHydrated(true);

    // Deep-link intents from the marketing pages (/pricing, /claim):
    //   ?claim=free → open the free-claim wizard; ?add=shop → open the shop.
    // Consumed once a session exists (watch effect below); strip from the URL so
    // a refresh or back-nav doesn't re-trigger it.
    try {
      const q = new URLSearchParams(location.search);
      const want = q.get("claim") ? "claim" : q.get("add") === "shop" ? "shop" : null;
      if (want) {
        setIntent(want);
        q.delete("claim");
        q.delete("add");
        const qs = q.toString();
        history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : ""));
      }
    } catch {
      /* no-op */
    }
    // Register the PWA shell cache — but NOT on localhost/dev, where a cached
    // shell masks source edits. On localhost we go further and actively tear down
    // any service worker that was registered before this guard existed (it would
    // otherwise keep serving a stale shell) plus its caches. Production hosts get
    // the service worker as normal.
    const host = location.hostname;
    const isLocal =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "[::1]" ||
      host.endsWith(".local") ||
      host.endsWith(".localhost");
    if ("serviceWorker" in navigator) {
      if (isLocal) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister()))
          .catch(() => {});
        if (typeof caches !== "undefined") {
          caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
        }
      } else {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
    }

    if (restored?.xpub) {
      // Redeem any claim codes stashed before a checkout redirect — binds the
      // purchased handles to this keystore when the buyer returns.
      const pend = getPending();
      if (pend.length) {
        redeemPending(restored, pend)
          .then(({ handles, claimed, stillPending }) => {
            setPending(stillPending);
            if (claimed.length) {
              update({ ...(sessionRef.current ?? restored), handles });
              setClaimNotice(`Added ${claimed.join(", ")} to your handles.`);
            }
          })
          .catch(() => {});
      }

      // Revalidate the owned-handle list at most once per TTL (additively).
      if (Date.now() - getHandlesSyncedAt() > HANDLES_TTL_MS && !revalidated.current) {
        revalidated.current = true;
        const xpub = restored.xpub;
        discoverOwned(xpub)
          .then((handles) => {
            markHandlesSynced();
            if (sessionRef.current?.xpub === xpub) mergeHandles(handles);
          })
          .catch(() => {});
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once a session exists (restored, or just after sign-in), honor a pending
  // deep-link intent by opening that view.
  useEffect(() => {
    if (session && intent) {
      setEditing(null);
      setView(intent === "claim" ? "claimFree" : "shop");
      setIntent(null);
    }
  }, [session, intent]);

  // Desktop is a sidebar + editor layout, so auto-open the first handle when
  // nothing is selected on the default view (the sidebar always shows the list).
  useEffect(() => {
    if (session && !editing && view === "dashboard" && session.handles.length > 0) {
      setEditing(session.handles[0].handle);
    }
  }, [session, editing, view]);

  const selectHandle = (handle: string) => {
    setEditing(handle);
    setView("dashboard");
    setDrawerOpen(false);
  };

  const signOut = () => {
    clearSession();
    clearCache();
    setEditing(null);
    setView("dashboard");
    setSession(null);
  };

  const foot = (
    <footer className="mg-foot mg-foot--page">© 2026 Impervious Inc · nacho.io</footer>
  );

  if (!hydrated) {
    return <main className="lp-manage" aria-busy="true" />;
  }

  if (!session) {
    return (
      <>
        <div className="mg-appbar">
          <div className="mg-appbar-inner">
            <a className="mg-appbar-logo" href="/" aria-label="nacho"><Logo height={32} /></a>
            <nav className="mg-appbar-nav">
              <a href="/pricing">Pricing</a>
              <a href="/pricing" className="mg-appbar-signup">Sign up</a>
            </nav>
          </div>
        </div>
        <main className="lp-manage lp-manage--center">
          {intent && (
            <div className="mg-nudge" style={{ background: "#fff7ec", borderColor: "#f2dcc0", marginBottom: 14 }}>
              <p className="mg-nudge-body" style={{ color: "#8a5a1e", margin: 0 }}>
                {intent === "claim"
                  ? "Sign in to claim your handle — or create a new account below."
                  : "Sign in or create an account to buy a handle."}
              </p>
            </div>
          )}
          <SignIn onSignedIn={update} />
        </main>
        {foot}
      </>
    );
  }

  const selected = editing
    ? session.handles.find((h) => h.handle === editing)
    : null;
  const canBuy = typeof session.xpub === "string";

  let body;
  if (selected) {
    body = (
      <HandleEditor
        key={selected.handle}
        session={session}
        entry={selected}
        onBack={() => setDrawerOpen(true)}
        onPreview={setPreviewRecs}
        onThemePreview={setPreviewTheme}
      />
    );
  } else if (view === "account") {
    body = (
      <AccountView session={session} onBack={() => setView("dashboard")} onSignOut={signOut} onSessionChange={update} />
    );
  } else if (view === "add") {
    body = (
      <AddHandleSheet
        onClaimFree={() => setView("claimFree")}
        onShop={() => setView("shop")}
        onRedeem={() => setView("redeem")}
        onBack={() => setView("dashboard")}
      />
    );
  } else if (view === "claimFree") {
    body = (
      <ClaimFreeView
        session={session}
        onSessionChange={update}
        onBack={() => setView("dashboard")}
        onPaidInstead={() => setView("shop")}
      />
    );
  } else if (view === "shop") {
    body = <ShopView onBack={() => setView("dashboard")} />;
  } else if (view === "redeem") {
    body = (
      <RedeemView
        session={session}
        onSessionChange={update}
        onBack={() => setView("dashboard")}
      />
    );
  } else {
    // Default (no handle selected): the auto-select effect fills `editing`
    // whenever handles exist, so this only shows the first-handle prompt.
    body =
      session.handles.length === 0 ? (
        <div className="mg-card">
          <h1 className="mg-page-title" style={{ fontSize: 24, marginBottom: 8 }}>Get your first handle</h1>
          <p className="mg-sub" style={{ margin: "0 0 16px" }}>
            A name like you@bitcoin — free with a verified X, Hacker News or Stacker
            News account, or $25 once.
          </p>
          {canBuy && (
            <>
              <button className="mg-btn mg-btn--accent" onClick={() => setView("claimFree")}>Claim a free handle</button>
              <div style={{ height: 10 }} />
              <button className="mg-btn mg-btn--ghost" onClick={() => setView("shop")}>Buy a handle</button>
            </>
          )}
        </div>
      ) : null;
  }

  const goHome = () => {
    setEditing(null);
    setView("dashboard");
  };

  const sidebar = (closeDrawer = false) => (
    <Sidebar
      session={session}
      selected={editing}
      onSelect={selectHandle}
      onClaimFree={() => { if (closeDrawer) setDrawerOpen(false); setEditing(null); setView("claimFree"); }}
      onShop={() => { if (closeDrawer) setDrawerOpen(false); setEditing(null); setView("shop"); }}
    />
  );

  return (
    <>
      <div className="mg-appbar mg-appbar--app">
        <div className="mg-appbar-inner">
          <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
            <button className="mg-burger" onClick={() => setDrawerOpen(true)} aria-label="Open handles" type="button">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </button>
            <button className="mg-appbar-logo" onClick={goHome} aria-label="nacho"><Logo height={32} /></button>
          </div>
          <nav className="mg-appbar-nav">
            <button className={view === "account" ? "on" : ""} onClick={() => { setEditing(null); setView("account"); }}>Account</button>
            <button onClick={signOut}>Sign out</button>
          </nav>
        </div>
      </div>

      <main className="lp-manage lp-manage--app">
        <div className={`mg-shell${selected ? " mg-shell--3" : ""}`}>
          <aside className="mg-side">{sidebar()}</aside>
          <div className="mg-main">
            {claimNotice && (
              <div className="mg-nudge" style={{ background: "#e7f5ec", borderColor: "#c7e8d3" }}>
                <p className="mg-nudge-body" style={{ color: "#197a43", margin: 0, flex: 1 }}>{claimNotice}</p>
                <button className="mg-link-btn" style={{ padding: 2 }} onClick={() => setClaimNotice(null)} aria-label="Dismiss">✕</button>
              </div>
            )}
            <PasskeyOffer session={session} onSessionChange={update} variant="nudge" />
            {body}
          </div>
          {selected && (
            <aside className="mg-prev">
              <LivePreview handle={selected.handle} recs={previewRecs} theme={previewTheme} />
            </aside>
          )}
        </div>

        {drawerOpen && (
          <>
            <div className="mg-scrim" onClick={() => setDrawerOpen(false)} />
            <div className="mg-drawer" role="dialog" aria-modal="true" aria-label="Your handles">
              {sidebar(true)}
            </div>
          </>
        )}
      </main>
      {foot}
    </>
  );
}
