"use client";

import { useState } from "react";
import {
  searchHandles,
  cartAdd,
  cartRemove,
  checkout,
  type SpaceMatch,
  type PayMethod,
} from "@/lib/atbitcoinClient";
import { recordMeta, glyphBackground } from "@/lib/records";
import { addPending } from "./pendingClaims";

const dollars = (cents?: number) =>
  typeof cents === "number" ? `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}` : "";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type CartItem = { handle: string; price?: number };

export default function ShopView({ onBack }: { onBack: () => void }) {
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
      setCart((c) => (inCart(m.handle) ? c : [...c, { handle: m.handle, price: m.price }]));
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
        // Used in prod (https nacho.io); dropped on localhost → pending-claims
        // flow catches it when the buyer returns to /app.
        returnUrl: `${location.origin}/checkout/success`,
      });
      // Stash the codes so they auto-redeem when the buyer returns to /app.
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

  const Glyph = ({ handle }: { handle: string }) => {
    const meta = recordMeta("txt", handle.split("@")[1] === "bitcoin" ? "bitcoin" : "website");
    return (
      <span className="mg-shop-chip" style={{ background: glyphBackground(meta) }} aria-hidden="true">
        {handle.replace(/^@/, "")[0]?.toUpperCase() ?? "@"}
      </span>
    );
  };

  return (
    <>
      <header className="mg-head">
        <button className="mg-link-btn" onClick={onBack}>
          ‹ Handles
        </button>
        <div className="mg-row-handle" style={{ fontSize: 16 }}>
          Shop
        </div>
      </header>

      {/* Search */}
      <div className="mg-card">
        <p className="mg-sub">
          Search for an available <b>@bitcoin</b> handle. One $25 payment, no renewal — yours forever.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
          style={{ display: "flex", gap: 8 }}
        >
          <input
            className="mg-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. alice"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button className="mg-btn mg-btn--primary" style={{ width: "auto", flex: "0 0 auto" }} type="submit" disabled={searching || !q.trim()}>
            {searching ? <span className="mg-spin" /> : "Search"}
          </button>
        </form>
        {searchErr && <p className="mg-err" style={{ margin: "12px 0 0" }}>{searchErr}</p>}
      </div>

      {/* Results */}
      {results && results.length > 0 && (
        <div className="mg-list" style={{ margin: "16px 0 18px" }}>
          {results.map((m) => {
            const available = m.status === "available";
            return (
              <div key={m.handle} className="mg-row" style={{ cursor: "default" }}>
                <Glyph handle={m.handle} />
                <div className="mg-row-main">
                  <div className="mg-row-handle">{m.handle}</div>
                  <div className="mg-row-sub">
                    {available ? dollars(m.price) : m.status === "taken" ? "Taken" : m.status}
                  </div>
                </div>
                {available ? (
                  inCart(m.handle) ? (
                    <span className="mg-verify on">In cart</span>
                  ) : (
                    <button className="mg-verify" onClick={() => add(m)} disabled={pending === m.handle} type="button">
                      {pending === m.handle ? "Adding…" : "Add"}
                    </button>
                  )
                ) : (
                  <span className="mg-row-sub" style={{ flex: "0 0 auto" }}>—</span>
                )}
              </div>
            );
          })}
        </div>
      )}
      {results && results.length === 0 && (
        <p className="mg-note">No keynames found for “{q.trim()}”.</p>
      )}
      {cartErr && <p className="mg-err">{cartErr}</p>}

      {/* Cart + checkout */}
      {cart.length > 0 && (
        <>
          <p className="mg-section-label">Cart · {dollars(total)}</p>
          <div className="mg-list" style={{ marginBottom: 16 }}>
            {cart.map((c) => (
              <div key={c.handle} className="mg-row" style={{ cursor: "default" }}>
                <Glyph handle={c.handle} />
                <div className="mg-row-main">
                  <div className="mg-row-handle">{c.handle}</div>
                  <div className="mg-row-sub">{dollars(c.price)}</div>
                </div>
                <button className="mg-edit-del" onClick={() => remove(c.handle)} disabled={pending === c.handle} aria-label="Remove" type="button">
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="mg-card">
            <p className="mg-section-label" style={{ margin: "0 0 10px" }}>Pay with</p>
            <div className="mg-method-tabs">
              {([["stripe", "Card"], ["lightning", "Lightning"], ["bitcoin", "Bitcoin"]] as [PayMethod, string][]).map(
                ([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    className={`mg-method-tab${method === m ? " on" : ""}`}
                    onClick={() => setMethod(m)}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
            {needsEmail && (
              <label className="mg-field" style={{ marginTop: 6 }}>
                <span className="mg-field-label">Email (for your receipt + redeem codes)</span>
                <input
                  className="mg-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  type="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </label>
            )}
            <button
              className="mg-btn mg-btn--primary"
              style={{ marginTop: 6 }}
              onClick={pay}
              disabled={paying || !emailOk}
            >
              {paying ? <span className="mg-spin" /> : null}
              {paying ? "Starting checkout…" : `Pay ${dollars(total)}`}
            </button>
            {payErr && <p className="mg-err">{payErr}</p>}
          </div>

          <p className="mg-note">
            You’ll finish payment on atbitcoin, then come back here — your new
            keynames bind to this keystore automatically once the payment settles.
          </p>
        </>
      )}

      <p className="mg-note" style={{ textAlign: "center" }}>
        Have an X, Hacker News or Stacker News account?{" "}
        <a href="/claim" style={{ fontWeight: 600 }}>You may get one free ↗</a>
      </p>
    </>
  );
}
