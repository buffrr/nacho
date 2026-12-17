"use client";

import { useState, useEffect } from "react";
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
import { KeynameAvatar } from "../KeynameAvatar";
import { MorphingKeynameAvatar } from "../MorphingKeynameAvatar";
import type { WebSession } from "./types";

const dollars = (cents?: number) =>
  typeof cents === "number" ? `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}` : "$25";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const tldOf = (h: string) => h.split("@")[1] ?? "";

// Where atbitcoin returns the buyer after Stripe/BTCPay. atbitcoin only honors
// return_url for its allowlisted origins, so in production we pin it to our
// canonical site — https://nacho.io, overridable with NEXT_PUBLIC_NACHO_SITE_URL
// for staging — rather than location.origin, which on a www/preview host would be
// a non-allowlisted URL that atbitcoin silently drops. In dev we use the local
// origin: atbitcoin drops that too (not allowlisted), so the buyer lands on
// atbitcoin's own success page and the pending-claims flow redeems on their next
// /app visit — and it keeps dev checkouts off the production domain.
function checkoutReturnUrl(): string {
  const site =
    process.env.NODE_ENV === "production"
      ? (process.env.NEXT_PUBLIC_NACHO_SITE_URL ?? "https://nacho.io").replace(/\/+$/, "")
      : location.origin;
  return `${site}/checkout/success`;
}

// Suffixes shown before a search / before the namespace list loads (the real
// suffixes + prices arrive with results). Both currently allow free claims.
const DEFAULT_TLDS = ["bitcoin", "orbee"];

type CartItem = { handle: string; price?: number };

// The three-step progress, shown on the add-a-keyname flow (step 1 here; the
// prove/pay step lives in ClaimFreeView, "It's yours" is the dashboard).
function Stepper() {
  const steps: [string, string, boolean][] = [
    ["1", "Choose keynames", true],
    ["2", "Prove or pay", false],
    ["3", "It's yours", false],
  ];
  return (
    <ol aria-label="Progress" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", listStyle: "none", margin: 0, padding: 0 }}>
      {steps.map(([n, label, active], i) => (
        <li key={n} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 34, padding: "0 14px 0 8px", borderRadius: 999, background: active ? "#1C1917" : "#EFEFF2", color: active ? "#FFFFFF" : "#9A9AA4", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 20, height: 20, borderRadius: "50%", background: active ? "#FFFFFF" : "#D9D9DE", color: active ? "#1C1917" : "#FFFFFF", fontSize: 12, fontWeight: 700 }}>{n}</span>
            {label}
          </span>
          {i < 2 && <span aria-hidden="true" style={{ width: 16, height: 1, background: "#D9D9DE" }} />}
        </li>
      ))}
    </ol>
  );
}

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

  // Live search: the field has no button (per the design) — availability
  // resolves as you type, debounced. Also covers a pre-searched name (from a
  // "not found" profile's "Get this keyname") since it seeds `q`.
  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => void search(), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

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
      const res = await checkout(method, { email: email.trim() || undefined, returnUrl: checkoutReturnUrl() });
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
  const sortedResults = results
    ? [...results].sort((a, b) => (a.status === "available" ? 0 : 1) - (b.status === "available" ? 0 : 1))
    : [];

  const row = (keyBase: string, name: string, suffix: string, opts: { taken?: boolean; price?: number; m?: SpaceMatch }, divider: boolean) => {
    const { taken, m } = opts;
    const added = m ? inCart(m.handle) : false;
    const busy = m ? pending === m.handle : false;
    return (
      <li key={keyBase} style={{ position: "relative", display: "flex", alignItems: "center", gap: 12, minHeight: 60, padding: "8px 12px 8px 16px" }}>
        {divider && <span aria-hidden="true" style={{ position: "absolute", left: 60, right: 0, top: 0, height: 1, background: "#E5E5EA" }} />}
        <span style={{ flex: "none", opacity: taken ? 0.5 : 1 }}><KeynameAvatar name={`${name}@${suffix}`} size={32} /></span>
        <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em", opacity: taken ? 0.5 : 1 }}>
          {name}<span style={{ fontWeight: 400, color: "#6E6E73" }}>@{suffix}</span>
        </span>
        {taken ? (
          <span style={{ paddingRight: 8, fontSize: 15, color: "#9A9AA4" }}>Taken</span>
        ) : (
          <>
            <span style={{ paddingRight: 4, fontSize: 15, color: "#6E6E73", whiteSpace: "nowrap" }}>{dollars(opts.price)}</span>
            {m &&
              (added ? (
                <button type="button" onClick={() => toggleRow(m)} disabled={busy} aria-pressed="true" aria-label={`Remove ${m.handle}`} style={{ flex: "none", height: 44, minWidth: 64, padding: "0 4px", border: 0, background: "transparent", color: "#197A43", display: "inline-flex", alignItems: "center", justifyContent: "flex-end", gap: 5, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  Added
                </button>
              ) : (
                <button type="button" onClick={() => toggleRow(m)} disabled={busy} aria-label={`Add ${m.handle}`} style={{ flex: "none", height: 34, minWidth: 64, padding: "0 16px", border: 0, borderRadius: 999, background: "#EFEFF2", color: "#1C1917", font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
                  {busy ? "…" : "Add"}
                </button>
              ))}
          </>
        )}
      </li>
    );
  };

  return (
    <div style={{ width: "100%", maxWidth: cart.length > 0 ? 1040 : 680, margin: "0 auto" }}>
      {/* Header: first keyname gets the "You're in" welcome; adding another gets
          the progress stepper + Cancel. */}
      {firstTime ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 32, paddingTop: 20 }}>
          <span style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, height: 32, padding: "0 14px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(0, 0, 0, 0.06)", fontSize: 13, fontWeight: 600, color: "#3a3a3c" }}>
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="#FFD25A" stroke="#111" strokeWidth="2" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
            You&apos;re in
          </span>
          <h1 style={{ margin: 0, fontSize: "clamp(32px, 4.4vw, 46px)", lineHeight: 1.03, fontWeight: 700, letterSpacing: "-0.04em" }}>Now pick your first keyname.</h1>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 22, marginBottom: 32, paddingTop: 4 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <Stepper />
            <button type="button" onClick={onBack} style={{ minHeight: 44, padding: "0 6px", border: 0, background: "transparent", color: "#1C1917", font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>Cancel</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h1 style={{ margin: 0, fontSize: "clamp(28px, 3.6vw, 38px)", lineHeight: 1.05, fontWeight: 700, letterSpacing: "-0.03em" }}>Find your keyname</h1>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#6E6E73" }}>Search to see where your keyname is available.</p>
          </div>
        </div>
      )}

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
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
          <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, height: 56, padding: "0 16px 0 12px", borderRadius: 14, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #D9D9DE" }}>
              <span style={{ flex: "none", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {q.trim() ? (
                  <MorphingKeynameAvatar name={`${q.trim()}@${allTlds[0] ?? "bitcoin"}`} size={32} />
                ) : (
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6E6E73" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                )}
              </span>
              <input id="shopq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a keyname" aria-label="Find your keyname" autoCapitalize="none" autoCorrect="off" spellCheck={false} style={{ flex: "1 1 auto", minWidth: 0, height: 52, border: 0, outline: 0, background: "transparent", font: "inherit", fontSize: 17, fontWeight: 500, color: "#1C1917" }} />
              {searching && <span aria-hidden="true" style={{ flex: "none", width: 14, height: 14, borderRadius: "50%", border: "2px solid #D9D9DE", borderTopColor: "#1C1917", animation: "mgspin 0.7s linear infinite" }} />}
            </div>
            {searchErr && <p className="mg-err" style={{ margin: "2px 0 0" }}>{searchErr}</p>}
          </section>

          {/* Results list — flat card, status as a caption beneath (per the board) */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <section aria-label="Results" style={{ borderRadius: 16, background: "#FFFFFF", overflow: "hidden" }}>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" }}>
                {idle
                  ? allTlds.map((sfx, i) => row(`idle-${sfx}`, idleName, sfx, {}, i > 0))
                  : sortedResults.map((m, i) =>
                      row(m.handle, m.handle.split("@")[0], m.handle.split("@")[1] ?? "bitcoin", { taken: m.status !== "available", price: m.price, m }, i > 0),
                    )}
              </ul>
            </section>
            <p role="status" style={{ margin: 0, padding: "0 4px", fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>{status}</p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "0 4px" }}>
            <p style={{ margin: 0, padding: "6px 0", fontSize: 15, lineHeight: 1.5, color: "#6E6E73" }}>
              Have an X, Hacker News or Stacker News account? <span style={{ fontWeight: 600, color: "#1C1917" }}>One keyname can be free.</span> Add it to your cart to see the option.
            </p>
            <button type="button" onClick={() => setShowCode((v) => !v)} aria-expanded={showCode} style={{ alignSelf: "flex-start", minHeight: 44, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 15, color: "#6E6E73", cursor: "pointer" }}>
              Already bought a keyname? <span style={{ fontWeight: 600, color: "#1C1917", textDecoration: "underline", textUnderlineOffset: 3 }}>Redeem a code</span>
            </button>
            {showCode && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, maxWidth: 460, marginTop: 4 }}>
                <input value={code} onChange={(e) => { setCode(e.target.value); setRedeemMsg(null); }} aria-label="Your code" placeholder="Your code" autoCapitalize="characters" spellCheck={false} style={{ flex: "1 1 200px", minWidth: 0, height: 52, padding: "0 18px", border: 0, outline: 0, borderRadius: 14, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #D9D9DE", font: "inherit", fontSize: 16, color: "#1C1917" }} />
                <button type="button" onClick={redeem} disabled={redeeming} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 52, padding: "0 22px", border: 0, borderRadius: 14, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", background: "#1C1917", color: "#FFFFFF", opacity: redeeming ? 0.6 : 1 }}>{redeeming ? "…" : "Redeem"}</button>
                {redeemMsg ? (
                  <p style={{ flex: "1 1 100%", margin: 0, fontSize: 14, color: redeemMsg.ok ? "#197A43" : "#B4540F" }}>{redeemMsg.text}</p>
                ) : (
                  <p style={{ flex: "1 1 100%", margin: 0, fontSize: 14, color: "#6E6E73" }}>This adds a keyname you&apos;ve already paid for to this account.</p>
                )}
              </div>
            )}

            <button type="button" onClick={() => setShowAdv((v) => !v)} aria-expanded={showAdv} style={{ alignSelf: "flex-start", minHeight: 36, marginTop: 2, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 13.5, color: "#9a9aa4", cursor: "pointer" }}>
              Advanced {showAdv ? "▾" : "▸"}
            </button>
            {showAdv && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 460 }}>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#6E6E73" }}>
                  Have a keyname&apos;s secret key? Import it to manage that one keyname here. Get it from the nacho app → the keyname → Show secret key.
                </p>
                <input value={impHandle} onChange={(e) => { setImpHandle(e.target.value); setImpErr(""); }} aria-label="Keyname" placeholder="alice@bitcoin" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={impBusy} style={{ height: 52, padding: "0 18px", border: 0, outline: 0, borderRadius: 14, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #D9D9DE", font: "inherit", fontSize: 16, color: "#1C1917" }} />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <input value={impKey} onChange={(e) => { setImpKey(e.target.value); setImpErr(""); }} aria-label="Secret key" placeholder="64-character hex key" type="password" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={impBusy} style={{ flex: "1 1 200px", minWidth: 0, height: 52, padding: "0 18px", border: 0, outline: 0, borderRadius: 14, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #D9D9DE", font: "inherit", fontSize: 16, color: "#1C1917" }} />
                  <button type="button" onClick={importKey} disabled={impBusy || !impHandle.trim() || !impKey.trim()} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 52, padding: "0 22px", border: 0, borderRadius: 14, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", background: "#1C1917", color: "#FFFFFF", opacity: impBusy || !impHandle.trim() || !impKey.trim() ? 0.6 : 1 }}>{impBusy ? "Checking…" : "Import keyname"}</button>
                </div>
                {impErr && <p style={{ margin: 0, fontSize: 14, color: "#B4540F" }}>{impErr}</p>}
              </div>
            )}
          </div>
        </div>

        {/* Right: cart — the grid cell reveals + fades in once it has items */}
        <div className="add-cart">
          <aside className="add-cart-inner" aria-label="Your cart" style={{ boxSizing: "border-box", padding: 20, borderRadius: 16, background: "#FFFFFF" }}>
            {cart.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 17, lineHeight: "24px", fontWeight: 600, letterSpacing: "-0.01em" }}>Your cart</h2>
                <span style={{ fontSize: 14, color: "#6e6e73" }}>{cart.length === 1 ? "1 keyname" : `${cart.length} keynames`}</span>
              </div>

              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 2 }}>
                {cart.map((c) => {
                  const free = c.handle === effectiveFree;
                  return (
                    <li key={c.handle} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44 }}>
                      <KeynameAvatar name={c.handle} size={24} />
                      <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 15, fontWeight: 600, letterSpacing: "-0.005em" }}>{c.handle.split("@")[0]}<span style={{ fontWeight: 400, color: "#6E6E73" }}>@{tldOf(c.handle)}</span></span>
                      {free && <span style={{ display: "inline-flex", alignItems: "center", height: 22, padding: "0 9px", borderRadius: 999, background: "#E3F3E8", color: "#197A43", fontSize: 12, fontWeight: 700 }}>Free</span>}
                      <span style={{ fontSize: 15, color: "#6e6e73", textDecoration: free ? "line-through" : "none" }}>{dollars(c.price)}</span>
                      <button type="button" onClick={() => remove(c.handle)} disabled={pending === c.handle} aria-label={`Remove ${c.handle}`} style={{ flex: "none", width: 44, height: 44, marginRight: -10, border: 0, borderRadius: "50%", background: "transparent", color: "#6e6e73", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* "Make one free" — a toggle; on proves an eligible account for the
                  dearest free-eligible keyname (per the AddName board). */}
              {freeItems.length > 0 && (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 15, fontWeight: 600, letterSpacing: "-0.005em", color: "#1C1917" }}>Make one free</p>
                      <p style={{ margin: "2px 0 0", fontSize: 13, lineHeight: "18px", color: "#6E6E73" }}>Prove an X, Hacker News or Stacker News account you own.</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!!effectiveFree}
                      aria-label="Make one free"
                      onClick={() => {
                        if (effectiveFree) { clearFree(); return; }
                        const best = [...freeItems].sort((a, b) => (b.price ?? 2500) - (a.price ?? 2500))[0];
                        if (best) makeFree(best.handle);
                      }}
                      style={{ flex: "none", width: 51, height: 44, padding: 0, border: 0, background: "transparent", display: "inline-flex", alignItems: "center", cursor: "pointer" }}
                    >
                      <span style={{ width: 51, height: 31, boxSizing: "border-box", padding: 2, borderRadius: 999, background: effectiveFree ? "#1C1917" : "#D5D5DA", display: "flex", transition: "background 0.2s ease" }}>
                        <span style={{ width: 27, height: 27, borderRadius: "50%", background: "#FFFFFF", boxShadow: "0 1px 2px rgba(0, 0, 0, 0.2)", transform: effectiveFree ? "translateX(20px)" : "translateX(0)", transition: "transform 0.2s cubic-bezier(.2,.8,.2,1)" }} />
                      </span>
                    </button>
                  </div>
                  <div aria-hidden="true" style={{ height: 1, background: "#E5E5EA" }} />
                </>
              )}

              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                <span style={{ fontSize: 15, color: "#6e6e73" }}>Total, paid once</span>
                <span style={{ fontSize: 28, lineHeight: "34px", fontWeight: 700, letterSpacing: "-0.025em" }}>{dollars(total)}</span>
              </div>

              {owes && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#6e6e73" }}>Pay with</span>
                  <div role="group" aria-label="Payment method" style={{ display: "flex", width: "100%", boxSizing: "border-box", padding: 3, borderRadius: 12, background: "#E4E4E8" }}>
                    {([["stripe", "Card"], ["bitcoin", "Bitcoin"], ["lightning", "Lightning"]] as [PayMethod, string][]).map(([m, label]) => {
                      const on = method === m;
                      return (
                        <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={on} style={{ flex: "1 1 0", minWidth: 0, height: 38, padding: "0 10px", border: 0, borderRadius: 9, font: "inherit", fontSize: 15, fontWeight: on ? 600 : 500, cursor: "pointer", background: on ? "#FFFFFF" : "transparent", color: "#1C1917", boxShadow: on ? "0 1px 2px rgba(0, 0, 0, 0.1)" : "none" }}>{label}</button>
                      );
                    })}
                  </div>
                </div>
              )}
              {owes && needsEmail && (
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for your receipt + codes" type="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Email for your receipt and codes" style={{ height: 48, padding: "0 16px", border: 0, outline: 0, borderRadius: 12, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #D9D9DE", font: "inherit", fontSize: 15, color: "#1C1917" }} />
              )}

              <button
                type="button"
                onClick={() => (effectiveFree ? setMode("prove") : pay())}
                disabled={paying || (owes && !emailOk)}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 50, borderRadius: 999, border: 0, font: "inherit", fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em", cursor: "pointer", background: "#1C1917", color: "#FFFFFF", opacity: paying || (owes && !emailOk) ? 0.6 : 1 }}
              >
                {paying ? "Starting checkout…" : effectiveFree ? (owes ? `Prove account, then pay ${dollars(total)}` : "Prove account and get it") : `Pay ${dollars(total)}`}
              </button>
              {payErr && <p className="mg-err" style={{ margin: 0 }}>{payErr}</p>}

              <p style={{ margin: 0, textAlign: "center", fontSize: 13, lineHeight: "18px", color: "#6e6e73" }}>
                {effectiveFree
                  ? owes
                    ? "First you prove the account, then you pay for the rest on a secure checkout page."
                    : "Nothing to pay. Your keyname shows up here once the account is proved."
                  : "You’ll pay on a secure checkout page and come straight back."}
              </p>
            </div>
            )}
          </aside>
        </div>
      </div>
      {cartErr && <p className="mg-err" style={{ marginTop: 12 }}>{cartErr}</p>}
    </div>
  );
}
