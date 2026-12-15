"use client";

import { useState, useEffect, useRef } from "react";
import {
  searchHandles,
  cartAdd,
  cartRemove,
  checkout,
  claimCode,
  fetchNamespaces,
  type SpaceMatch,
  type PayMethod,
} from "@/lib/atbitcoinClient";
import { nextScriptPubkey, nextDerivedPath, isValidPrivkeyHex, pubFromPrv, p2trScriptFromPub } from "@/lib/keys";
import { resolveScript } from "@/lib/fabric";
import { addPending } from "./pendingClaims";
import ClaimFreeView from "./ClaimFreeView";
import type { WebSession } from "./types";

const dollars = (cents?: number) =>
  typeof cents === "number" ? `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}` : "$25";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const tldOf = (h: string) => h.split("@")[1] ?? "";

// Suffixes shown before a search / before the namespace list loads (the real
// suffixes + prices arrive with results). Both currently allow free claims.
const DEFAULT_TLDS = ["bitcoin", "orbee"];

type CartItem = { handle: string; price?: number };

export default function ShopView({
  session,
  onSessionChange,
  onBack,
  onSetup,
  firstTime = false,
  initialQuery = null,
}: {
  session: WebSession;
  onSessionChange: (s: WebSession) => void;
  onBack: () => void;
  onSetup?: (handle: string) => void;
  firstTime?: boolean;
  initialQuery?: string | null;
}) {
  const [mode, setMode] = useState<"shop" | "prove">("shop");
  const [q, setQ] = useState(initialQuery?.trim() ?? "");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SpaceMatch[] | null>(null);
  const [searchErr, setSearchErr] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [freeId, setFreeId] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [cartErr, setCartErr] = useState("");

  const [method, setMethod] = useState<PayMethod>("stripe");
  const [email, setEmail] = useState("");
  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState("");

  const [showCode, setShowCode] = useState(false);
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Advanced: import a single keyname you own by its secret key (the app's "Show
  // secret key"), added alongside the session's existing keynames.
  const [showAdv, setShowAdv] = useState(false);
  const [impHandle, setImpHandle] = useState("");
  const [impKey, setImpKey] = useState("");
  const [impBusy, setImpBusy] = useState(false);
  const [impErr, setImpErr] = useState("");

  // Namespaces + per-TLD free-claim flag (the registrar gates free claims per TLD).
  const [freeTlds, setFreeTlds] = useState<Set<string>>(new Set(DEFAULT_TLDS));
  const [allTlds, setAllTlds] = useState<string[]>(DEFAULT_TLDS);
  useEffect(() => {
    fetchNamespaces()
      .then((ns) => {
        if (!ns.length) return;
        setFreeTlds(new Set(ns.filter((n) => n.free).map((n) => n.tld)));
        setAllTlds(ns.map((n) => n.tld));
      })
      .catch(() => {});
  }, []);

  const inCart = (h: string) => cart.some((c) => c.handle === h);
  const priceOf = (h: string) => cart.find((c) => c.handle === h)?.price ?? 2500;
  const effectiveFree = freeId && inCart(freeId) ? freeId : null;
  const isFreeEligible = (h: string) => freeTlds.has(tldOf(h));
  const freeItems = cart.filter((c) => isFreeEligible(c.handle));

  // Pre-searched name (from a "not found" profile's "Get this keyname"): run the
  // search once on mount so they land straight on availability + Add.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current) return;
    autoRan.current = true;
    if (initialQuery?.trim()) search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async () => {
    const query = q.trim();
    if (!query) return;
    setSearching(true);
    setSearchErr("");
    try {
      setResults(await searchHandles(query));
    } catch {
      setSearchErr("Search failed. Try again.");
      setResults(null);
    } finally {
      setSearching(false);
    }
  };

  const add = async (m: SpaceMatch) => {
    setPending(m.handle);
    setCartErr("");
    try {
      await cartAdd(m.handle);
      setCart((c) => (c.some((x) => x.handle === m.handle) ? c : [...c, { handle: m.handle, price: m.price }]));
    } catch (e) {
      setCartErr((e as Error).message || "Couldn’t add that keyname.");
    } finally {
      setPending(null);
    }
  };

  const remove = async (handle: string) => {
    setPending(handle);
    setCartErr("");
    try {
      await cartRemove(handle);
    } catch {
      /* not in the paid cart (e.g. the free item) — ignore */
    } finally {
      setCart((c) => c.filter((x) => x.handle !== handle));
      if (freeId === handle) setFreeId(null);
      setPending(null);
    }
  };

  const toggleRow = (m: SpaceMatch) => (inCart(m.handle) ? remove(m.handle) : add(m));

  // Free = a discount applied in the cart, obtained by proving an account. Only
  // items whose TLD allows free claims are eligible (gated per-TLD by the
  // registrar — see freeTlds). Keep the paid cart to the items actually being
  // paid for: the free item leaves it, and a previous free item rejoins it.
  const makeFree = async (handle: string) => {
    const prev = freeId;
    try {
      if (prev && inCart(prev)) await cartAdd(prev);
      await cartRemove(handle);
    } catch {
      /* best effort */
    }
    setFreeId(handle);
  };
  const clearFree = async () => {
    try {
      if (freeId && inCart(freeId)) await cartAdd(freeId);
    } catch {
      /* best effort */
    }
    setFreeId(null);
  };

  const total = cart.reduce((s, c) => s + (c.price ?? 2500), 0) - (effectiveFree ? priceOf(effectiveFree) : 0);
  const owes = total > 0;
  const needsEmail = method !== "stripe";
  const emailOk = !needsEmail || EMAIL_RE.test(email.trim());

  const pay = async () => {
    setPayErr("");
    if (needsEmail && !emailOk) return setPayErr("Enter a valid email for your receipt and codes.");
    setPaying(true);
    try {
      const res = await checkout(method, { email: email.trim() || undefined, returnUrl: `${location.origin}/checkout/success` });
      addPending((res.codes ?? []).map((c) => ({ token: c.token, handle: c.handle, short_code: c.short_code })));
      window.location.href = res.checkout_url;
    } catch (e) {
      const err = e as { status?: number; data?: { message?: string }; message?: string };
      setPaying(false);
      setPayErr(
        err.status === 409
          ? err.data?.message ?? "Some keynames were just taken — refresh your cart."
          : err.message ?? "Couldn’t start checkout. Try again.",
      );
    }
  };

  const redeem = async () => {
    const c = code.trim();
    setRedeemMsg(null);
    if (!c) return setRedeemMsg({ ok: false, text: "Enter your code." });
    if (!session.xpub) return setRedeemMsg({ ok: false, text: "Sign in with your seed phrase or passkey first." });
    setRedeeming(true);
    try {
      const path = nextDerivedPath(session.handles);
      const res = await claimCode(c, nextScriptPubkey(session.xpub, session.handles));
      if (res.ok) {
        if (!session.handles.some((h) => h.handle === res.handle)) {
          onSessionChange({ ...session, handles: [...session.handles, { handle: res.handle, path }] });
        }
        setRedeemMsg({ ok: true, text: `${res.handle} is yours — it'll appear in your keynames shortly.` });
        setCode("");
      } else {
        setRedeemMsg({
          ok: false,
          text: res.status === 402
            ? "Payment hasn’t settled yet — wait a few seconds and try again."
            : res.status === 409
              ? "This code has already been redeemed."
              : "That code didn’t work. Check it and try again.",
        });
      }
    } catch {
      setRedeemMsg({ ok: false, text: "Couldn’t redeem that code. Try again." });
    } finally {
      setRedeeming(false);
    }
  };

  const importKey = async () => {
    const h = impHandle.trim().toLowerCase();
    const k = impKey.trim().toLowerCase();
    setImpErr("");
    if (!/^[a-z0-9._-]+@[a-z0-9._-]+$/.test(h)) return setImpErr("Enter the full keyname, e.g. alice@bitcoin.");
    if (!isValidPrivkeyHex(k)) return setImpErr("That doesn’t look like a valid secret key (64 hex characters).");
    if (session.handles.some((x) => x.handle === h)) return setImpErr(`${h} is already in your keynames.`);
    setImpBusy(true);
    try {
      // The key must control the keyname: its x-only pubkey → P2TR script must
      // match the keyname's on-network controlling script (anchor-verified).
      const ourScript = p2trScriptFromPub(pubFromPrv(k)).toLowerCase();
      const onchain = await resolveScript(h);
      if (!onchain) return setImpErr("Couldn’t find that keyname on the network. Check it and try again.");
      if (onchain !== ourScript) return setImpErr(`That key doesn’t control ${h}.`);
      onSessionChange({ ...session, handles: [...session.handles, { handle: h, privkey: k }] });
      onSetup?.(h);
    } catch {
      setImpErr("Couldn’t verify the key right now. Try again.");
    } finally {
      setImpBusy(false);
    }
  };

  // ── Prove step (for the free keyname) ────────────────────────────────────
  if (mode === "prove" && effectiveFree) {
    return (
      <ClaimFreeView
        handle={effectiveFree}
        session={session}
        onSessionChange={onSessionChange}
        onBack={() => setMode("shop")}
        hasPaid={owes}
        onProvenContinue={pay}
        onSetup={onSetup}
      />
    );
  }

  // ── Results rows (idle placeholders or real matches) ─────────────────────
  const idle = !results;
  const availCount = results?.filter((m) => m.status === "available").length ?? 0;
  const status = idle
    ? "Search to see where your keyname is available."
    : availCount === 0
      ? "Taken everywhere. Try another one."
      : `Available in ${availCount} of ${results!.length}.`;

  const idleName = q.trim() || "yourname";
  // The first-keyname hero previews the keyname being picked: it follows the
  // search box, but once something's in the cart it shows the last one added
  // (its name + real suffix) so the pop card matches what you just chose.
  const lastCart = cart.length ? cart[cart.length - 1].handle : null;
  const heroName = lastCart ? lastCart.split("@")[0] : idleName;
  const heroSuffix = lastCart ? tldOf(lastCart) : "bitcoin";
  const heroInitial = (heroName || "y").charAt(0);
  const sortedResults = results
    ? [...results].sort((a, b) => (a.status === "available" ? 0 : 1) - (b.status === "available" ? 0 : 1))
    : [];

  const row = (keyBase: string, name: string, suffix: string, opts: { taken?: boolean; price?: number; m?: SpaceMatch }) => {
    const { taken, m } = opts;
    const added = m ? inCart(m.handle) : false;
    const busy = m ? pending === m.handle : false;
    return (
      <li key={keyBase} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 64, padding: "0 12px 0 20px", borderTop: "1px solid #F1EBE2" }}>
        <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 18, letterSpacing: "-0.01em", opacity: taken ? 0.45 : 1 }}>
          <span style={{ fontWeight: 700 }}>{name}</span>
          <span style={{ fontWeight: 500, color: "#6F6860" }}>@{suffix}</span>
        </span>
        {taken ? (
          <span style={{ paddingRight: 10, fontSize: 14, color: "#6F6860" }}>Taken</span>
        ) : (
          <>
            <span style={{ fontSize: 15, color: "#3D3833", whiteSpace: "nowrap" }}>{dollars(opts.price)} once</span>
            {m && (
              <button type="button" onClick={() => toggleRow(m)} disabled={busy} aria-pressed={added} style={{ flex: "0 0 auto", minWidth: 96, height: 44, padding: "0 18px", border: 0, borderRadius: 999, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", background: added ? "#FFFFFF" : "#1C1917", color: added ? "#1C1917" : "#FFFFFF", boxShadow: "inset 0 0 0 1.5px #1C1917", opacity: busy ? 0.6 : 1 }}>
                {busy ? "…" : added ? "✓ Added" : "Add"}
              </button>
            )}
          </>
        )}
      </li>
    );
  };

  return (
    <>
      <style>{`
        .fc { transition: transform .35s cubic-bezier(.3,1.5,.5,1); }
        .fstack:hover .fc1 { transform: rotate(14deg) translate(22px,-6px) !important; }
        .fstack:hover .fc2 { transform: rotate(-13deg) translate(-20px,-4px) !important; }
        .fstack:hover .fc3 { transform: rotate(0deg) translateY(-4px) !important; }
        @keyframes fBob { 0%,100% { translate: 0 0; } 50% { translate: 0 -6px; } }
        .fc3 { animation: fBob 4s ease-in-out infinite; }
        @keyframes fTw { 0%,100% { scale: 1; opacity: 1; } 50% { scale: .8; opacity: .6; } }
        .fzap { animation: fTw 1.8s ease-in-out infinite; }
        .fstar { animation: fTw 2.4s .5s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .fc, .fc3, .fzap, .fstar { animation: none !important; transition: none !important; } }
      `}</style>
      {!firstTime && (
        <button className="mg-link-btn" onClick={onBack} style={{ marginLeft: -4 }}>‹ Keynames</button>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "24px 40px", paddingTop: firstTime ? 28 : 6, marginBottom: 28 }}>
        <div style={{ flex: "1 1 320px", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          {firstTime ? (
            <span style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, height: 32, padding: "0 14px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70,45,20,.06)", fontSize: 13, fontWeight: 600, color: "#3D3833" }}>
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="#FFD25A" stroke="#111" strokeWidth="2" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>You&apos;re in
            </span>
          ) : null}
          <h1 style={{ margin: 0, fontSize: "clamp(30px, 4.2vw, 44px)", lineHeight: 1.05, fontWeight: 700, letterSpacing: "-0.04em" }}>{firstTime ? "Now pick your first keyname." : "Add another keyname."}</h1>
          {firstTime ? null : (
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#6F6860" }}>Grab another one and point it anywhere you like.</p>
          )}
        </div>
        <div className="fstack" aria-hidden="true" style={{ flex: "0 0 300px", position: "relative", height: 210 }}>
          <div className="fc fc1" style={{ position: "absolute", left: 34, top: 6, width: 230, height: 150, borderRadius: 20, background: "#050805", boxShadow: "inset 0 0 0 1.5px #39FF14, 0 10px 24px rgba(20,60,10,.25)", transform: "rotate(9deg)", padding: 16, boxSizing: "border-box", fontFamily: "'IBM Plex Mono', ui-monospace, monospace", fontSize: 13, color: "#39FF14" }}>&gt; {heroName}@dev_</div>
          <div className="fc fc2" style={{ position: "absolute", left: 4, top: 22, width: 230, height: 150, borderRadius: 20, background: "linear-gradient(150deg, #2A2C5A, #5B2E7A)", boxShadow: "0 12px 26px rgba(60,40,110,.3)", transform: "rotate(-8deg)", padding: 16, boxSizing: "border-box", fontSize: 14, fontWeight: 600, color: "#CFC4F2" }}>{heroName}@key</div>
          <div className="fc fc3" style={{ position: "absolute", left: 30, top: 40, width: 240, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 12, padding: 18, borderRadius: 20, background: "#FFD25A", border: "2.5px solid #111", boxShadow: "0 5px 0 #111", color: "#111", fontFamily: "Lexend, Inter, sans-serif", transform: "rotate(-2deg)" }}>
            <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, borderRadius: "50%", background: "#EE5A5A", border: "2.5px solid #111", fontSize: 20, fontWeight: 800, textTransform: "uppercase" }}>{heroInitial}</span>
            <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
              <span style={{ fontSize: 26, lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.03em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{heroName}</span>
              <span style={{ fontSize: 16, fontWeight: 600, color: "#5A4300" }}>@{heroSuffix}</span>
            </span>
          </div>
          <svg className="fzap" width="34" height="34" viewBox="0 0 24 24" fill="#FFD25A" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" style={{ position: "absolute", right: -6, top: -8, transform: "rotate(14deg)" }}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
          <svg className="fstar" width="22" height="22" viewBox="0 0 24 24" fill="#EE5A5A" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" style={{ position: "absolute", left: -10, bottom: 6 }}><path d="M12 2l2.6 6.9L22 9.5l-5.6 4.6L18.2 22 12 17.8 5.8 22l1.8-7.9L2 9.5l7.4-.6z" /></svg>
        </div>
      </div>

      <style>{`
        .add-grid { display: grid; grid-template-columns: minmax(0,1fr) 0px; column-gap: 0; align-items: start; transition: grid-template-columns .42s cubic-bezier(.2,.8,.2,1), column-gap .42s cubic-bezier(.2,.8,.2,1); }
        .add-grid.open { grid-template-columns: minmax(0,1fr) 360px; column-gap: 32px; }
        .add-cart { position: sticky; top: 24px; overflow: hidden; min-width: 0; opacity: 0; transition: opacity .3s ease .05s; }
        .add-grid.open .add-cart { opacity: 1; }
        .add-cart-inner { width: 360px; transform: translateX(10px); transition: transform .42s cubic-bezier(.2,.8,.2,1); }
        .add-grid.open .add-cart-inner { transform: none; }
        @media (max-width: 820px) {
          .add-grid, .add-grid.open { grid-template-columns: minmax(0,1fr); column-gap: 0; }
          .add-cart { grid-row: 2; position: static; overflow: visible; margin-top: 24px; }
          .add-cart-inner { width: 100%; }
          .add-grid:not(.open) .add-cart { display: none; }
        }
        @media (prefers-reduced-motion: reduce) { .add-grid, .add-cart, .add-cart-inner { transition: none !important; } }
      `}</style>
      <div className={`add-grid${cart.length > 0 ? " open" : ""}`}>
        {/* Left: search + results + redeem */}
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 24 }}>
          <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {!firstTime && <label htmlFor="shopq" style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em" }}>Find your keyname</label>}
            <form onSubmit={(e) => { e.preventDefault(); if (!q.trim()) { document.getElementById("shopq")?.focus(); return; } search(); }} style={{ display: "flex", alignItems: "center", gap: 8, height: firstTime ? 68 : 60, padding: `0 6px 0 ${firstTime ? 26 : 22}px`, borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)" }}>
              <input id="shopq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a keyname" aria-label="Find your keyname" autoCapitalize="none" autoCorrect="off" spellCheck={false} style={{ flex: "1 1 auto", minWidth: 0, height: 48, border: 0, outline: 0, background: "transparent", font: "inherit", fontSize: 18, fontWeight: 500, color: "#1C1917" }} />
              <button type="submit" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 48, padding: "0 22px", border: 0, borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", background: "#1C1917", color: "#FFFFFF" }}>
                {searching ? "…" : "Search"}
              </button>
            </form>
            {searchErr && <p className="mg-err" style={{ margin: "4px 0 0" }}>{searchErr}</p>}
          </section>

          {/* Results list */}
          <section aria-label="Results" style={{ borderRadius: 24, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)", overflow: "hidden" }}>
            <p role="status" style={{ margin: 0, padding: "16px 20px", fontSize: 14, color: "#6F6860" }}>{status}</p>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" }}>
              {idle
                ? allTlds.map((sfx) => row(`idle-${sfx}`, idleName, sfx, {}))
                : sortedResults.map((m) =>
                    row(m.handle, m.handle.split("@")[0], m.handle.split("@")[1] ?? "bitcoin", { taken: m.status !== "available", price: m.price, m }),
                  )}
            </ul>
          </section>

          <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "0 6px" }}>
            <p style={{ margin: 0, padding: "6px 0", fontSize: 15, lineHeight: 1.5, color: "#6F6860" }}>
              Have an X, Hacker News or Stacker News account? <span style={{ fontWeight: 600, color: "#1C1917" }}>One keyname can be free.</span> Add it to your cart to see the option.
            </p>
            <button type="button" onClick={() => setShowCode((v) => !v)} aria-expanded={showCode} style={{ alignSelf: "flex-start", minHeight: 44, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 15, color: "#6F6860", cursor: "pointer" }}>
              Already bought a keyname? <span style={{ fontWeight: 600, color: "#1C1917", textDecoration: "underline", textUnderlineOffset: 3 }}>Redeem a code</span>
            </button>
            {showCode && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, maxWidth: 460, marginTop: 4 }}>
                <input value={code} onChange={(e) => { setCode(e.target.value); setRedeemMsg(null); }} aria-label="Your code" placeholder="Your code" autoCapitalize="characters" spellCheck={false} style={{ flex: "1 1 200px", minWidth: 0, height: 52, padding: "0 18px", border: 0, outline: 0, borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #E3DACE", font: "inherit", fontSize: 16, color: "#1C1917" }} />
                <button type="button" onClick={redeem} disabled={redeeming} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 52, padding: "0 22px", border: 0, borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", background: "#FFFFFF", color: "#1C1917", boxShadow: "inset 0 0 0 2px #1C1917", opacity: redeeming ? 0.6 : 1 }}>{redeeming ? "…" : "Redeem"}</button>
                {redeemMsg ? (
                  <p style={{ flex: "1 1 100%", margin: 0, fontSize: 14, color: redeemMsg.ok ? "#197A43" : "#B4540F" }}>{redeemMsg.text}</p>
                ) : (
                  <p style={{ flex: "1 1 100%", margin: 0, fontSize: 14, color: "#6F6860" }}>This adds a keyname you&apos;ve already paid for to this account.</p>
                )}
              </div>
            )}

            <button type="button" onClick={() => setShowAdv((v) => !v)} aria-expanded={showAdv} style={{ alignSelf: "flex-start", minHeight: 36, marginTop: 2, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 13.5, color: "#9B9284", cursor: "pointer" }}>
              Advanced {showAdv ? "▾" : "▸"}
            </button>
            {showAdv && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 460 }}>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#6F6860" }}>
                  Have a keyname&apos;s secret key? Import it to manage that one keyname here. Get it from the nacho app → the keyname → Show secret key.
                </p>
                <input value={impHandle} onChange={(e) => { setImpHandle(e.target.value); setImpErr(""); }} aria-label="Keyname" placeholder="alice@bitcoin" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={impBusy} style={{ height: 52, padding: "0 18px", border: 0, outline: 0, borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #E3DACE", font: "inherit", fontSize: 16, color: "#1C1917" }} />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <input value={impKey} onChange={(e) => { setImpKey(e.target.value); setImpErr(""); }} aria-label="Secret key" placeholder="64-character hex key" type="password" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={impBusy} style={{ flex: "1 1 200px", minWidth: 0, height: 52, padding: "0 18px", border: 0, outline: 0, borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #E3DACE", font: "inherit", fontSize: 16, color: "#1C1917" }} />
                  <button type="button" onClick={importKey} disabled={impBusy || !impHandle.trim() || !impKey.trim()} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 52, padding: "0 22px", border: 0, borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", background: "#1C1917", color: "#FFFFFF", opacity: impBusy || !impHandle.trim() || !impKey.trim() ? 0.6 : 1 }}>{impBusy ? "Checking…" : "Import keyname"}</button>
                </div>
                {impErr && <p style={{ margin: 0, fontSize: 14, color: "#B4540F" }}>{impErr}</p>}
              </div>
            )}
          </div>
        </div>

        {/* Right: cart — the grid cell reveals + fades in once it has items */}
        <div className="add-cart">
          <aside className="add-cart-inner" aria-label="Your cart" style={{ boxSizing: "border-box", padding: 24, borderRadius: 24, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)" }}>
            {cart.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>Your cart</h2>
                <span style={{ fontSize: 14, color: "#6F6860" }}>{cart.length === 1 ? "1 keyname" : `${cart.length} keynames`}</span>
              </div>

              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" }}>
                {cart.map((c) => {
                  const free = c.handle === effectiveFree;
                  const canFree = !!effectiveFree && !free && isFreeEligible(c.handle);
                  return (
                    <li key={c.handle} style={{ display: "flex", flexDirection: "column", padding: "8px 0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40 }}>
                        <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 16, fontWeight: 600 }}>{c.handle}</span>
                        {free && <span style={{ display: "inline-flex", alignItems: "center", height: 24, padding: "0 10px", borderRadius: 999, background: "#E3F3E8", color: "#197A43", fontSize: 12, fontWeight: 700 }}>Free</span>}
                        <span style={{ fontSize: 15, color: "#6F6860", textDecoration: free ? "line-through" : "none" }}>{dollars(c.price)}</span>
                        <button type="button" onClick={() => remove(c.handle)} disabled={pending === c.handle} aria-label={`Remove ${c.handle}`} style={{ flex: "0 0 36px", width: 36, height: 36, marginRight: -8, border: 0, borderRadius: "50%", background: "transparent", color: "#6F6860", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                        </button>
                      </div>
                      {canFree && (
                        <button type="button" onClick={() => makeFree(c.handle)} style={{ alignSelf: "flex-start", minHeight: 32, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 13, color: "#6F6860", textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}>Make this one free instead</button>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Free-as-discount box (only @bitcoin items are eligible) */}
              {!effectiveFree && freeItems.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 16, borderRadius: 18, background: "#F3FAF5", boxShadow: "inset 0 0 0 1px #CFE8D8" }}>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: "#3D3833" }}>
                    <strong style={{ fontWeight: 700, color: "#1C1917" }}>{cart.length === 1 ? "This one can be free." : "One of these can be free."}</strong> Prove an eligible X, Hacker News or Stacker News account you own.
                  </p>
                  <button type="button" onClick={() => makeFree([...freeItems].sort((a, b) => (b.price ?? 2500) - (a.price ?? 2500))[0].handle)} style={{ alignSelf: "flex-start", height: 40, padding: "0 16px", border: 0, borderRadius: 999, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", background: "#FFFFFF", color: "#197A43", boxShadow: "inset 0 0 0 1.5px #23995A" }}>{cart.length === 1 ? "Make it free" : "Make one free"}</button>
                </div>
              )}
              {effectiveFree && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 16, borderRadius: 18, background: "#F3FAF5", boxShadow: "inset 0 0 0 1px #CFE8D8" }}>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: "#3D3833" }}>
                    <strong style={{ fontWeight: 700, color: "#1C1917" }}>{effectiveFree} is free</strong> once you prove an account. That&apos;s the next step.
                  </p>
                  <button type="button" onClick={clearFree} style={{ alignSelf: "flex-start", minHeight: 32, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 13, color: "#6F6860", textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}>{cart.length === 1 ? "I’d rather pay for it" : "I’d rather pay for all of them"}</button>
                </div>
              )}

              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, paddingTop: 16, borderTop: "1px solid #EBE3D8" }}>
                <span style={{ fontSize: 15, color: "#3D3833" }}>Total, paid once</span>
                <span style={{ fontSize: 30, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.03em" }}>{dollars(total)}</span>
              </div>

              {owes && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#6F6860" }}>Pay with</span>
                  <div role="group" aria-label="Payment method" style={{ display: "flex", gap: 6 }}>
                    {([["stripe", "Card"], ["bitcoin", "Bitcoin"], ["lightning", "Lightning"]] as [PayMethod, string][]).map(([m, label]) => {
                      const on = method === m;
                      return (
                        <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={on} style={{ flex: "1 1 0", minWidth: 0, height: 44, padding: "0 8px", border: 0, borderRadius: 999, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", background: on ? "#1C1917" : "#FFFFFF", color: on ? "#FFFFFF" : "#1C1917", boxShadow: `inset 0 0 0 1px ${on ? "#1C1917" : "#E3DACE"}` }}>{label}</button>
                      );
                    })}
                  </div>
                </div>
              )}
              {owes && needsEmail && (
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for your receipt + codes" type="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Email for your receipt and codes" style={{ height: 48, padding: "0 18px", border: 0, outline: 0, borderRadius: 999, background: "#FBF6EF", boxShadow: "inset 0 0 0 1px #E3DACE", font: "inherit", fontSize: 15, color: "#1C1917" }} />
              )}

              <button
                type="button"
                onClick={() => (effectiveFree ? setMode("prove") : pay())}
                disabled={paying || (owes && !emailOk)}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 54, borderRadius: 999, border: 0, font: "inherit", fontSize: 16, fontWeight: 700, cursor: "pointer", background: "#1C1917", color: "#FFFFFF", opacity: paying || (owes && !emailOk) ? 0.6 : 1 }}
              >
                {paying ? "Starting checkout…" : effectiveFree ? (owes ? `Prove account, then pay ${dollars(total)}` : "Prove account and get it") : `Pay ${dollars(total)}`}
              </button>
              {payErr && <p className="mg-err" style={{ margin: 0 }}>{payErr}</p>}

              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: "#6F6860" }}>
                {effectiveFree
                  ? owes
                    ? "First you prove the account, then you pay for the rest on a secure checkout page. Your keynames show up here as soon as the payment clears."
                    : "Nothing to pay. Your keyname shows up here as soon as the account is proved."
                  : "You’ll pay on a secure checkout page and come straight back. Your new keynames show up here as soon as the payment clears."}
              </p>
            </div>
            )}
          </aside>
        </div>
      </div>
      {cartErr && <p className="mg-err" style={{ marginTop: 12 }}>{cartErr}</p>}
    </>
  );
}
