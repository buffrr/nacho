"use client";

import { useEffect, useRef, useState } from "react";
import "./manage.css";
import SignIn from "./SignIn";
import Sidebar from "./Sidebar";
import HandleEditor from "./HandleEditor";
import AccountView from "./AccountView";
import ShopView from "./ShopView";
import RedeemView from "./RedeemView";
import { loadSession, saveSession, clearSession } from "./sessionStore";
import { clearCache, getHandlesSyncedAt, markHandlesSynced, HANDLES_TTL_MS } from "./cache";
import { getPending, setPending, redeemPending } from "./pendingClaims";
import { discoverOwned } from "@/lib/fabric";
import { Logo } from "../Logo";
import type { WebSession } from "./types";

type View = "dashboard" | "account" | "shop" | "redeem";

export default function AppPage() {
  const [session, setSession] = useState<WebSession | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [view, setView] = useState<View>("dashboard");
  const [claimNotice, setClaimNotice] = useState<string | null>(null);
  // A deep-link intent from the marketing pages, pending a session.
  const [intent, setIntent] = useState<null | "claim" | "shop">(null);
  // A keyname to pre-search in the shop (e.g. from a "not found" profile's "Get
  // this keyname"); survives the sign-in gate since it lives in state.
  const [shopName, setShopName] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // True while a keyname editor has the verify flow open — the shell drops the
  // sidebar so verify is a full-width takeover (matches the board).
  const [proving, setProving] = useState(false);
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
        const name = q.get("name");
        if (name) setShopName(name);
        q.delete("claim");
        q.delete("add");
        q.delete("name");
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
              setClaimNotice(`Added ${claimed.join(", ")} to your keynames.`);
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
      setView("shop");
      setIntent(null);
    }
  }, [session, intent]);

  // Desktop is a sidebar + editor layout, so auto-open the first handle when
  // nothing is selected on the default view (the sidebar always shows the list).
  // NOT while a deep-link intent (shop/claim) is pending: that intent is about to
  // switch to a non-dashboard view, and auto-selecting here would race it —
  // leaving `editing` set (so the keyname editor renders) while `view` becomes
  // "shop" (so the sidebar is dropped), i.e. a keyname with no sidebar until a
  // refresh. Letting the intent settle first means the shop opens cleanly.
  useEffect(() => {
    if (session && !editing && view === "dashboard" && !intent && session.handles.length > 0) {
      setEditing(session.handles[0].handle);
    }
  }, [session, editing, view, intent]);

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
              <a href="/app?add=shop" className="mg-appbar-signup">Sign up</a>
            </nav>
          </div>
        </div>
        <main className="lp-manage lp-manage--center">
          {/* No separate banner — the buy/claim context lives in the card's own
              subtitle (see SignIn's `purpose`), matching the account-screen design. */}
          <SignIn onSignedIn={update} purpose={intent ? "signup" : "signin"} />
        </main>
        {foot}
      </>
    );
  }

  const selected = editing
    ? session.handles.find((h) => h.handle === editing)
    : null;
  const canBuy = typeof session.xpub === "string";
  // Keys the workspace content so React remounts it on every switch (between a
  // keyname editor, Account, the shop, redeem) — that replays the rise+fade in
  // manage.css. Distinct per handle too, so moving between keynames animates.
  const viewKey = selected ? `h:${selected.handle}` : view;
  // The keynames sidebar only earns its space once there's a list to show. With
  // a single keyname (the common case) we drop it and let the editor use the
  // full width; "Add keyname" moves to the app bar. Zero keynames is the
  // first-keyname screen, which has never had a sidebar.
  const hasSidebar = session.handles.length > 1;

  let body;
  if (selected) {
    body = (
      <HandleEditor
        key={selected.handle}
        session={session}
        entry={selected}
        onBack={() => setDrawerOpen(true)}
        hasList={hasSidebar}
        onProvingChange={setProving}
      />
    );
  } else if (view === "account") {
    body = (
      <AccountView session={session} onBack={() => setView("dashboard")} onSignOut={signOut} onSessionChange={update} />
    );
  } else if (view === "shop") {
    body = (
      <ShopView
        session={session}
        onSessionChange={update}
        onBack={() => setView("dashboard")}
        onSetup={(h) => { setView("dashboard"); setEditing(h); }}
        initialQuery={shopName}
      />
    );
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
      session.handles.length === 0 && canBuy ? (
        <ShopView
          firstTime
          session={session}
          onSessionChange={update}
          onBack={() => setDrawerOpen(true)}
          onSetup={(h) => { setView("dashboard"); setEditing(h); }}
          initialQuery={shopName}
        />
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
      onAdd={() => { if (closeDrawer) setDrawerOpen(false); setEditing(null); setView("shop"); }}
    />
  );

  return (
    <>
      <div className="mg-appbar mg-appbar--app">
        <div className="mg-appbar-inner">
          <button className="mg-appbar-logo" onClick={goHome} aria-label="nacho"><Logo height={32} /></button>
          <nav className="mg-appbar-nav">
            {session.handles.length === 1 && view !== "shop" && (
              <button className="mg-appbar-add" onClick={() => { setEditing(null); setView("shop"); }}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 1 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" /><circle cx="16.5" cy="7.5" r="0.6" fill="currentColor" /></svg>
                Add keyname
              </button>
            )}
            <button className={view === "account" ? "on" : ""} onClick={() => { setEditing(null); setView("account"); }}>Account</button>
            <button onClick={signOut}>Sign out</button>
          </nav>
        </div>
      </div>

      <main className="lp-manage lp-manage--app">
        {claimNotice && (
          <div className="mg-nudge mg-nudge--strip" style={{ background: "#e7f5ec", boxShadow: "inset 0 0 0 1px #c7e8d3" }}>
            <p className="mg-nudge-body" style={{ color: "#197a43", margin: 0, flex: 1 }}>{claimNotice}</p>
            <button className="mg-link-btn" style={{ padding: 2 }} onClick={() => setClaimNotice(null)} aria-label="Dismiss">✕</button>
          </div>
        )}

        {/* Zero keynames = the "Get your first keyname" screen: no sidebar, a
            single column capped + centered (matches the AppEmpty board). */}
        {!hasSidebar || view === "shop" || view === "account" ? (
          // The add-a-keyname flow is a full-screen stepper (no sidebar), per the
          // design — ShopView centres itself, so no outer cap for it.
          <div
            className="mg-work"
            style={view !== "shop" && session.handles.length === 0 ? { maxWidth: 820, margin: "0 auto", width: "100%" } : undefined}
          >
            <div className="mg-view" key={viewKey}>{body}</div>
          </div>
        ) : (
          <div className={`mg-shell${proving ? " mg-shell--proving" : ""}`}>
            <aside className="mg-side">{sidebar()}</aside>
            <div className="mg-work">
              <div className="mg-view" key={viewKey}>{body}</div>
            </div>
          </div>
        )}

        {drawerOpen && hasSidebar && (
          <>
            <div className="mg-scrim" onClick={() => setDrawerOpen(false)} />
            <div className="mg-drawer" role="dialog" aria-modal="true" aria-label="Your keynames">
              {sidebar(true)}
            </div>
          </>
        )}
      </main>
      {foot}
    </>
  );
}
