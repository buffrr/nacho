"use client";

import { useEffect, useRef, useState } from "react";
import "../../app/manage.css";
import { loadSession, saveSession } from "../../app/sessionStore";
import { getPending, setPending, redeemPending } from "../../app/pendingClaims";

// Post-payment landing (atbitcoin return_url target). The buyer comes back here
// after paying on Stripe/BTCPay; the per-handle claim codes were stashed before
// the redirect, so we redeem them against this keystore's next keys — polling a
// few times because a code is 402 until its payment settles — then hand off to
// /app. If atbitcoin dropped our return_url (dev / non-allowlisted host), the
// user instead lands on atbitcoin's own success page and /app claims on return.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type State = "working" | "done" | "processing" | "needsSignin" | "nothing";

export default function CheckoutSuccess() {
  const [state, setState] = useState<State>("working");
  const [claimed, setClaimed] = useState<string[]>([]);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    (async () => {
      if (!loadSession()?.xpub) {
        setState(getPending().length ? "needsSignin" : "nothing");
        return;
      }
      if (getPending().length === 0) {
        setState("nothing");
        return;
      }

      // Retry while codes remain unsettled (Lightning/Stripe settle in seconds;
      // on-chain BTC can take longer, so we hand off to /app after a while).
      const got: string[] = [];
      for (let i = 0; i < 8; i++) {
        const session = loadSession();
        if (!session?.xpub) break;
        const { handles, claimed: c, stillPending } = await redeemPending(session, getPending());
        if (c.length) {
          saveSession({ ...session, handles });
          got.push(...c);
          setClaimed([...got]);
        }
        setPending(stillPending);
        if (stillPending.length === 0) {
          setState("done");
          return;
        }
        await sleep(3000);
      }
      setState(got.length ? "done" : "processing");
    })();
  }, []);

  const Frame = ({ children }: { children: React.ReactNode }) => (
    <main className="lp-manage">
      <header className="mg-head">
        <div className="mg-brand" style={{ color: "#1c1917", fontSize: 18 }}>nacho</div>
      </header>
      {children}
    </main>
  );

  if (state === "working") {
    return (
      <Frame>
        <div className="mg-card">
          <span className="mg-spin" /> Confirming your payment and setting up your keynames…
        </div>
      </Frame>
    );
  }

  if (state === "needsSignin") {
    return (
      <Frame>
        <div className="mg-card">
          <h1 className="mg-title" style={{ fontSize: 20 }}>Payment received</h1>
          <p className="mg-sub" style={{ marginBottom: 0 }}>
            Sign in with your seed phrase to add your names into this browser —
            your redeem codes are also in your email as a backup.
          </p>
        </div>
        <a className="mg-btn mg-btn--primary" style={{ marginTop: 16 }} href="/app">Sign in</a>
      </Frame>
    );
  }

  if (state === "nothing") {
    return (
      <Frame>
        <div className="mg-card">
          <p className="mg-sub" style={{ margin: 0 }}>Nothing to set up here. Open your keynames to manage them.</p>
        </div>
        <a className="mg-btn mg-btn--primary" style={{ marginTop: 16 }} href="/app">Go to my keynames</a>
      </Frame>
    );
  }

  // done / processing
  return (
    <Frame>
      <div className="mg-card">
        <h1 className="mg-title" style={{ fontSize: 20 }}>
          {claimed.length > 0 ? "Your keynames are yours 🎉" : "Payment is processing"}
        </h1>
        {claimed.length > 0 && (
          <p className="mg-section-label" style={{ margin: "10px 0 8px" }}>Added</p>
        )}
        {claimed.map((h) => (
          <div key={h} className="mg-row-handle" style={{ marginBottom: 4 }}>{h}</div>
        ))}
        <p className="mg-sub" style={{ margin: "14px 0 0" }}>
          {state === "processing"
            ? "Your payment is still settling (on-chain can take a few minutes). Your keynames will appear in your list automatically when it clears."
            : "They’re bound to new keys in this keystore and ready to edit."}
        </p>
      </div>
      <a className="mg-btn mg-btn--primary" style={{ marginTop: 16 }} href="/app">Go to my keynames</a>
    </Frame>
  );
}
