"use client";

import { useState, type CSSProperties } from "react";
import {
  searchHandles,
  cartAdd,
  cartRemove,
  checkout,
  type SpaceMatch,
  type PayMethod,
} from "@/lib/atbitcoinClient";
import { addPending } from "./pendingClaims";

const dollars = (cents?: number) =>
  typeof cents === "number" ? `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}` : "";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type CartItem = { handle: string; price?: number };

// Each result renders as a tilted themed card, cycling these two looks (from the
// "Add a keyname" concept): pop yellow, then dusk purple.
type CardTheme = {
  card: CSSProperties;
  avatar: CSSProperties;
  tag: CSSProperties;
  space: string;
  takenFg: string;
  addBg: string;
  addFg: string;
  inFg: string;
  btnBorder: string;
  btnShadow?: string;
  dashBorder: string; // idle placeholder "Search to see…" pill
};
const POP: CardTheme = {
  card: { background: "#FFD25A", border: "2.5px solid #111", boxShadow: "0 5px 0 #111", color: "#111", fontFamily: "Lexend, Inter, sans-serif", transform: "rotate(-1.2deg)" },
  avatar: { background: "#EE5A5A", border: "2.5px solid #111", color: "#111" },
  tag: { border: "2px solid #111", background: "#FFF6D6", color: "#111" },
  space: "#5A4300",
  takenFg: "#5A4300",
  addBg: "#111111", addFg: "#FFD25A", inFg: "#111111", btnBorder: "2.5px solid #111",
  dashBorder: "2.5px dashed rgba(17,17,17,.45)",
};
const DUSK: CardTheme = {
  card: { background: "linear-gradient(150deg, #2A2C5A, #5B2E7A)", boxShadow: "0 14px 30px rgba(60, 40, 110, 0.28)", color: "#FFFFFF", transform: "rotate(1deg)" },
  avatar: { background: "rgba(255,255,255,.18)", boxShadow: "inset 0 0 0 2px rgba(255,255,255,.55)", color: "#FFFFFF" },
  tag: { background: "rgba(255,255,255,.16)", color: "#FFFFFF" },
  space: "#CFC4F2",
  takenFg: "#CFC4F2",
  addBg: "#FFFFFF", addFg: "#2A2C5A", inFg: "#FFFFFF", btnBorder: "0", btnShadow: "inset 0 0 0 2px #FFFFFF",
  dashBorder: "2.5px dashed rgba(255,255,255,.5)",
};
const THEMES = [POP, DUSK];

// Avatar colours for a cart row, themed by the name's space (pop for @bitcoin,
// dusk otherwise) to echo the result cards.
const cartAvatar = (handle: string): CSSProperties =>
  handle.split("@")[1] === "bitcoin"
    ? { background: "#FFD25A", color: "#111111", border: "2px solid #111111" }
    : { background: "linear-gradient(150deg, #2A2C5A, #5B2E7A)", color: "#FFFFFF" };

export default function ShopView({
  onBack,
  onRedeem,
  onFree,
  firstTime = false,
}: {
  onBack: () => void;
  onRedeem?: () => void;
  onFree?: () => void; // in-app free flow (falls back to the /claim page)
  firstTime?: boolean; // the zero-keyname "Get your first keyname" variant
}) {
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SpaceMatch[] | null>(null);
  const [searchErr, setSearchErr] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [pending, setPending] = useState<string | null>(null); // handle being add/removed
  const [cartErr, setCartErr] = useState("");

  const [method, setMethod] = useState<PayMethod>("stripe");
  const [email, setEmail] = useState("");
  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState("");

  const inCart = (h: string) => cart.some((c) => c.handle === h);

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
      /* ignore — remove locally anyway */
    } finally {
      setCart((c) => c.filter((x) => x.handle !== handle));
      setPending(null);
    }
  };

  const toggle = (m: SpaceMatch) => (inCart(m.handle) ? remove(m.handle) : add(m));

  const total = cart.reduce((s, c) => s + (c.price ?? 0), 0);
  const needsEmail = method !== "stripe";
  const emailOk = !needsEmail || EMAIL_RE.test(email.trim());

  const pay = async () => {
    setPayErr("");
    if (cart.length === 0) return;
    if (needsEmail && !emailOk) return setPayErr("Enter a valid email for your receipt and codes.");
    setPaying(true);
    try {
      const res = await checkout(method, {
        email: email.trim() || undefined,
        returnUrl: `${location.origin}/checkout/success`,
      });
      addPending(
        (res.codes ?? []).map((c) => ({ token: c.token, handle: c.handle, short_code: c.short_code })),
      );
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

  const availCount = results?.filter((m) => m.status === "available").length ?? 0;
  const status = !results
    ? ""
    : availCount === 0
      ? "Taken on every space — try another one."
      : `${availCount} available. Add the one${availCount > 1 ? "s" : ""} you want.`;

  return (
    <>
      {firstTime ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 0 8px" }}>
          <h1 style={{ margin: 0, fontSize: "clamp(32px, 5vw, 46px)", lineHeight: 1.05, fontWeight: 700, letterSpacing: "-0.04em" }}>Get your first keyname</h1>
          <p style={{ margin: 0, maxWidth: 560, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>A name like you@bitcoin that you hold with your own keys. Yours for $25 once, or free with an eligible account.</p>
        </div>
      ) : (
        <header className="mg-head">
          <button className="mg-link-btn" onClick={onBack}>‹ Keynames</button>
          <div className="mg-row-handle" style={{ fontSize: 16 }}>Add a keyname</div>
        </header>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 32 }}>
        {/* Left: find + results + redeem */}
        <div style={{ flex: "1 1 460px", minWidth: 0, display: "flex", flexDirection: "column", gap: 24 }}>
          <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {!firstTime && <label htmlFor="shopq" style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em" }}>Find your keyname</label>}
            <form onSubmit={(e) => { e.preventDefault(); search(); }} style={{ display: "flex", alignItems: "center", gap: 8, height: firstTime ? 68 : 60, padding: `0 6px 0 ${firstTime ? 26 : 22}px`, borderRadius: 999, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)" }}>
              <input
                id="shopq"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search for a keyname"
                aria-label="Find your keyname"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                style={{ flex: "1 1 auto", minWidth: 0, height: 48, border: 0, outline: 0, background: "transparent", font: "inherit", fontSize: 18, fontWeight: 500, color: "#1C1917" }}
              />
              <button type="submit" disabled={searching || !q.trim()} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 48, padding: "0 22px", border: 0, borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", background: "#1C1917", color: "#FFFFFF", opacity: searching || !q.trim() ? 0.55 : 1 }}>
                {searching ? "…" : "Search"}
              </button>
            </form>
            {searchErr && <p className="mg-err" style={{ margin: "4px 0 0" }}>{searchErr}</p>}
          </section>

          {/* Idle: placeholder cards previewing what a result looks like */}
          {!results && (
            <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <p style={{ margin: 0, padding: "0 6px", fontSize: 15, color: "#6F6860" }}>Letters, numbers and hyphens. $25 once each, no renewals.</p>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 22, padding: "4px 4px 8px" }}>
                {([["@bitcoin", POP], ["@orbee", DUSK]] as [string, CardTheme][]).map(([space, t]) => {
                  const nm = q.trim() || "yourname";
                  return (
                    <div key={space} style={{ flex: "1 1 200px", minWidth: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 18, padding: 22, borderRadius: 22, ...t.card }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                        <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 46, height: 46, borderRadius: "50%", boxSizing: "border-box", fontSize: 20, fontWeight: 800, textTransform: "uppercase", ...t.avatar }}>{nm.charAt(0)}</span>
                        <span style={{ display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, ...t.tag }}>$25 once</span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                        <span style={{ fontSize: 30, lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.03em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nm}</span>
                        <span style={{ fontSize: 17, fontWeight: 600, color: t.space }}>{space}</span>
                      </div>
                      <span style={{ marginTop: "auto", display: "inline-flex", alignItems: "center", justifyContent: "center", height: 50, borderRadius: 999, fontSize: 14, fontWeight: 600, border: t.dashBorder, color: t.takenFg }}>Search to see if it&apos;s available</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {results && (
            <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <p role="status" style={{ margin: 0, padding: "0 6px", fontSize: 15, color: "#6F6860" }}>{status}</p>
              {results.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 22, padding: "4px 4px 8px" }}>
                  {results.map((m, i) => {
                    const t = THEMES[i % THEMES.length];
                    const name = m.handle.split("@")[0];
                    const space = `@${m.handle.split("@")[1] ?? "bitcoin"}`;
                    const available = m.status === "available";
                    const inc = inCart(m.handle);
                    const busy = pending === m.handle;
                    return (
                      <div key={m.handle} style={{ flex: "1 1 200px", minWidth: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 18, padding: 22, borderRadius: 22, ...t.card }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                          <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 46, height: 46, borderRadius: "50%", boxSizing: "border-box", fontSize: 20, fontWeight: 800, textTransform: "uppercase", ...t.avatar }}>{name.charAt(0)}</span>
                          <span style={{ display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, ...t.tag }}>{available ? `${dollars(m.price) || "$25"} once` : "Taken"}</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                          <span style={{ fontSize: 30, lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.03em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                          <span style={{ fontSize: 17, fontWeight: 600, color: t.space }}>{space}</span>
                        </div>
                        {available ? (
                          <button type="button" onClick={() => toggle(m)} disabled={busy} aria-pressed={inc} style={{ marginTop: "auto", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, height: 50, padding: "0 20px", borderRadius: 999, font: "inherit", fontSize: 15, fontWeight: 700, cursor: "pointer", border: t.btnBorder, boxShadow: t.btnShadow, background: inc ? "transparent" : t.addBg, color: inc ? t.inFg : t.addFg, opacity: busy ? 0.6 : 1 }}>
                            {busy ? "…" : inc ? "✓ In cart" : "Add to cart"}
                          </button>
                        ) : (
                          <span style={{ marginTop: "auto", display: "inline-flex", alignItems: "center", justifyContent: "center", height: 50, borderRadius: 999, fontSize: 15, fontWeight: 600, background: "rgba(0,0,0,.12)", color: t.takenFg }}>Already taken</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
          {cartErr && <p className="mg-err">{cartErr}</p>}

          <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "0 6px" }}>
            <p style={{ margin: 0, padding: "10px 0", fontSize: 15, lineHeight: 1.5, color: "#6F6860" }}>
              Have an X, Hacker News or Stacker News account?{" "}
              {onFree ? (
                <button type="button" onClick={onFree} style={{ padding: 0, border: 0, background: "transparent", font: "inherit", fontWeight: 600, color: "#1C1917", textDecoration: "underline", textUnderlineOffset: 3, whiteSpace: "nowrap", cursor: "pointer" }}>You may get one free</button>
              ) : (
                <a href="/claim" style={{ fontWeight: 600, color: "#1C1917", textDecoration: "underline", textUnderlineOffset: 3, whiteSpace: "nowrap" }}>You may get one free</a>
              )}
            </p>
            {onRedeem && (
              <button type="button" onClick={onRedeem} style={{ alignSelf: "flex-start", minHeight: 44, padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 15, color: "#6F6860", cursor: "pointer" }}>
                Already bought a keyname? <span style={{ fontWeight: 600, color: "#1C1917", textDecoration: "underline", textUnderlineOffset: 3 }}>Redeem a code</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: cart */}
        <aside aria-label="Your cart" style={{ flex: "1 1 300px", maxWidth: 380, minWidth: 0, position: "sticky", top: 24, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 18, padding: 24, borderRadius: 24, background: "#FFFFFF", boxShadow: "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)" }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>Your cart</h2>
            <span style={{ fontSize: 14, color: "#6F6860" }}>{cart.length === 1 ? "1 keyname" : `${cart.length} keynames`}</span>
          </div>

          {cart.length === 0 ? (
            <p style={{ margin: 0, padding: "18px 0", fontSize: 15, lineHeight: 1.45, color: "#6F6860" }}>Nothing here yet. Search for a keyname and add it.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" }}>
                {cart.map((c) => (
                  <li key={c.handle} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 52 }}>
                    <span aria-hidden="true" style={{ flex: "0 0 34px", width: 34, height: 34, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, textTransform: "uppercase", boxSizing: "border-box", ...cartAvatar(c.handle) }}>{c.handle.charAt(0)}</span>
                    <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 16, fontWeight: 600 }}>{c.handle}</span>
                    <span style={{ fontSize: 15, color: "#6F6860" }}>{dollars(c.price) || "$25"}</span>
                    <button type="button" onClick={() => remove(c.handle)} disabled={pending === c.handle} aria-label={`Remove ${c.handle}`} style={{ flex: "0 0 36px", width: 36, height: 36, marginRight: -8, border: 0, borderRadius: "50%", background: "transparent", color: "#6F6860", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                  </li>
                ))}
              </ul>

              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, paddingTop: 16, borderTop: "1px solid #EBE3D8" }}>
                <span style={{ fontSize: 15, color: "#3D3833" }}>Total, paid once</span>
                <span style={{ fontSize: 30, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.03em" }}>{dollars(total) || "$0"}</span>
              </div>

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

              {needsEmail && (
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email for your receipt + codes"
                  type="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Email for your receipt and codes"
                  style={{ height: 48, padding: "0 18px", border: 0, outline: 0, borderRadius: 999, background: "#FBF6EF", boxShadow: "inset 0 0 0 1px #E3DACE", font: "inherit", fontSize: 15, color: "#1C1917" }}
                />
              )}

              <button type="button" onClick={pay} disabled={paying || !emailOk} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, height: 54, borderRadius: 999, border: 0, font: "inherit", fontSize: 16, fontWeight: 700, cursor: "pointer", background: "#1C1917", color: "#FFFFFF", opacity: paying || !emailOk ? 0.6 : 1 }}>
                {paying ? "Starting checkout…" : `Pay ${dollars(total) || "$0"}`}
              </button>
              {payErr && <p className="mg-err" style={{ margin: 0 }}>{payErr}</p>}

              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: "#6F6860" }}>You&apos;ll pay on a secure checkout page and come straight back. Your new keynames show up here as soon as the payment clears.</p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
