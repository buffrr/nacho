"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import "./HeroPhone.css";
import { initKeyAnim, type KeyAnim } from "./heroPhoneAnim";
import { Icon } from "@/lib/icons";

// Run the init before the browser paints, so the phone is sized (its --s scale set
// on .ka and the wrapper) and its first frame drawn in the first paint — no fade-up
// from hidden, and the controls never flash at the fallback scale before snapping to
// the real one. Falls back to useEffect on the server to avoid the SSR warning.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// The hero's animated 3D phone. A grid of public-key characters swirls into the
// keyname glyph, which becomes the @ of alice@bitcoin; the device turns over to
// the signed profile, a tap opens an X proof, and it cross-verifies — then it
// rests on the verified frame. Controls (play/pause + chapter dots) sit under it.
// Markup is a faithful port of HomeFrame.dc.html's `.ka` stage; the imperative
// canvas/flip driver lives in heroPhoneAnim.ts. It respects reduced motion.

export function HeroPhone() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const api = useRef<KeyAnim | null>(null);

  useIsoLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    api.current = initKeyAnim(wrap);
    return () => {
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  return (
    <div
      className="hero-stage"
      ref={wrapRef}
      // --s is the scene scale fit() computes from the column width. On wide screens
      // the content box is capped (1222) so the phone column is a constant width and
      // --s is a fixed 0.968 — seed it here so the server/first paint is already at the
      // right size (phone + controls), before fit() confirms the same value. Narrower
      // (901–1222px) viewports get a tiny correction from fit() on mount.
      style={{ "--s": 0.968, flex: "0.85 1 380px", minWidth: 0, display: "flex", flexDirection: "column", gap: 0 } as CSSProperties}
    >
      <div className="ka" style={{ "--s": 0.968 } as CSSProperties}>
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
          <defs>
            <symbol id="ka-km" viewBox="0 0 195 195">
              <path d="M105.625 76.1241C105.625 87.1587 96.6803 96.1035 85.6461 96.1035C74.6116 96.1035 65.6664 87.1587 65.6664 76.1241C65.6664 65.0896 74.6116 56.1448 85.6461 56.1448C96.6803 56.1448 105.625 65.0896 105.625 76.1241Z" />
              <path d="M105.626 56.1428V84.1139C105.626 88.3531 107.31 92.4184 110.308 95.4162C113.305 98.4135 117.37 100.097 121.609 100.097C125.849 100.097 129.914 98.4135 132.912 95.4162C135.909 92.4184 137.593 88.3531 137.593 84.1139V76.1222C137.593 65.8481 134.546 55.8048 128.839 47.2622C123.13 38.7196 115.018 32.0615 105.526 28.1297C96.0336 24.198 85.589 23.1693 75.5124 25.1737C65.4353 27.1781 56.1794 32.1255 48.9148 39.3904C41.6498 46.6552 36.7024 55.9113 34.698 65.9879C32.6936 76.0645 33.7224 86.5091 37.6541 96.0012C41.5858 105.493 48.2439 113.606 56.7863 119.314C65.3289 125.022 75.3726 128.069 85.6467 128.069C103.228 128.069 112.02 131.266 122.409 141.655L128.802 148.048L104.827 172.024H152.778" />
            </symbol>
            <symbol id="ka-key" viewBox="0 0 100 100"><circle cx="30" cy="50" r="17" /><path d="M47 50h41M72 50v15M86 50v11" /></symbol>
            <symbol id="ka-seal" viewBox="0 0 24 24">
              <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="currentColor" />
              <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="currentColor" transform="rotate(45 12 12)" />
              <path d="M8 12.3l2.7 2.7L16 9.5" fill="none" stroke="var(--tick,#fff)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            </symbol>
            <symbol id="ka-chev" viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></symbol>
          </defs>
        </svg>
        <div className="fit" data-ka="fit">
          <div
            className="stage"
            role="img"
            aria-label="A gently tilted card filled with a grid of public key characters. The characters swirl into a line that draws the keyname symbol. The symbol shrinks to become the @ in alice@bitcoin, then its tail falls away to become the tip of a pointer to the key, leaving a plain @, under the words Your keyname and above the words tied to your public key, with the key shown beneath. The card turns over to a list headed Signed with your keyname: payment and verified accounts, appearing one after another. Tapping View proof on the X account opens a proof card with a post from @alice that reads: alice@bitcoin is my keyname. Both checks pass and the account is cross-verified."
          >
            <div className="sway"><div className="scene" data-ka="scene">
              <div className="rig is-pre" data-ka="rig" aria-hidden="true">

                <div className="at ground" />

                <div className="at phone"><div className="bob"><div className="flip">
                  <i className="edge" style={{ transform: "translateZ(-2px)" }} /><i className="edge" style={{ transform: "translateZ(-4px)" }} /><i className="edge" style={{ transform: "translateZ(-6px)" }} /><i className="edge" style={{ transform: "translateZ(-8px)" }} /><i className="edge" style={{ transform: "translateZ(-10px)" }} /><i className="edge" style={{ transform: "translateZ(-12px)" }} /><i className="edge" style={{ transform: "translateZ(-14px)" }} />
                  <div className="body" /><div className="back" /><i className="cam" /><i className="key1" /><i className="key2" /><i className="key3" />
                  <div className="ka-face">
                    <h1 className="signed" aria-label="Signed with your keyname"><span><b>Signed</b> <b>with</b></span><span><b>your</b> <b>keyname</b></span></h1>

                    <div className="pay">
                      <span><b>Pay alice</b><small>Choose how to pay</small></span>
                      <svg className="chev"><use href="#ka-chev" /></svg>
                    </div>

                    <h2 className="lab">Verified accounts</h2>
                    <div className="group">
                      <div className="acct">
                        <span className="acct-ic"><Icon name="globe" size={19} /></span>
                        <b>Website</b><span className="val">alice.dev</span>
                        <svg className="sl"><use href="#ka-seal" /></svg><svg className="chev"><use href="#ka-chev" /></svg>
                      </div>
                      <div className="acct x">
                        <span className="acct-ic"><Icon name="x" size={18} /></span>
                        <b>X</b><span className="val">alice</span>
                        <svg className="sl"><use href="#ka-seal" /></svg><svg className="chev"><use href="#ka-chev" /></svg>
                      </div>
                      <div className="xtra"><div className="xin">
                        <span className="btn"><svg className="arrow" viewBox="0 0 13 13"><path d="M3 10l7-7M4.5 3H10v5.5" /></svg>Visit page</span>
                        <span className="btn vp" data-ka="vp"><svg className="mini"><use href="#ka-seal" /></svg>View proof<i className="tap" /></span>
                      </div></div>
                      <div className="acct">
                        <span className="acct-ic"><Icon name="hackernews" size={19} /></span>
                        <b>Hacker News</b><span className="val">alice</span>
                        <svg className="sl"><use href="#ka-seal" /></svg><svg className="chev"><use href="#ka-chev" /></svg>
                      </div>
                      <div className="acct">
                        <span className="acct-ic"><Icon name="github" size={19} /></span>
                        <b>GitHub</b><span className="val">alice</span>
                        <svg className="sl"><use href="#ka-seal" /></svg><svg className="chev"><use href="#ka-chev" /></svg>
                      </div>
                    </div>

                    <div className="cast" />
                    <i className="finger" />
                  </div>
                  <div className="kside">
                    <div className="kface">
                      <p className="klab"><span className="kl0" data-ka="l0">Public key</span></p>
                      <canvas className="kcv" data-ka="cv" />
                    </div>
                  </div>
                </div></div></div>

                <div className="at proofAt"><div className="bob"><div className="proof">

                  <div className="pface">
                    <div className="phead"><span className="ptag">Proof</span><span className="v0">Checking the post on X…</span><span className="v1">Cross-verified</span></div>
                    <div className="post">
                      <div className="pwho">
                        <span className="pav">A</span>
                        <span><b>alice</b><small>@alice</small></span>
                        <span className="xt">x.com</span>
                      </div>
                      <p className="ptext"><mark>alice@bitcoin</mark> is my keyname.</p>
                    </div>
                    <ul className="checks">
                      <li className="c1"><i />Post by @alice names alice@bitcoin</li>
                      <li className="c2"><i />alice@bitcoin names @alice on X</li>
                    </ul>
                  </div>
                  <div className="ka-stamp">
                    <svg className="under"><use href="#ka-seal" /></svg>
                    <svg className="mid"><use href="#ka-seal" /></svg>
                    <svg><use href="#ka-seal" /></svg>
                  </div>
                </div></div></div>

              </div>
            </div></div>
          </div>
        </div>
      </div>
      <div className="ka-ctl">
        <button type="button" className="pp" data-ka="pp" data-s="play" aria-label="Play" onClick={() => api.current?.toggle()}>
          <svg className="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.2v11.6a.6.6 0 0 0 .92.5l9-5.8a.6.6 0 0 0 0-1L4.92 1.7A.6.6 0 0 0 4 2.2z" /></svg>
          <svg className="i-pause" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.6" height="12" rx="1" /><rect x="9.4" y="2" width="3.6" height="12" rx="1" /></svg>
          <svg className="i-replay" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5a5.5 5.5 0 1 0 5.3 7H11.6a3.9 3.9 0 1 1-1-4.1L8.9 7.1h4.6V2.5l-1.8 1.8A5.5 5.5 0 0 0 8 2.5z" /></svg>
        </button>
        <ol aria-label="Jump to a part of the animation">
          <li><button type="button" data-ka="b0" aria-label="Key" title="Key" onClick={() => api.current?.jump(0)}><i /></button></li>
          <li><button type="button" data-ka="b1" aria-label="Name" title="Name" onClick={() => api.current?.jump(1)}><i /></button></li>
          <li><button type="button" data-ka="b2" aria-label="Profile" title="Profile" onClick={() => api.current?.jump(2)}><i /></button></li>
          <li><button type="button" data-ka="b3" aria-label="Proof" title="Proof" onClick={() => api.current?.jump(3)}><i /></button></li>
          <li><button type="button" data-ka="b4" aria-label="Verified" title="Verified" onClick={() => api.current?.jump(4)}><i /></button></li>
        </ol>
      </div>
    </div>
  );
}
