"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import "./home.css";
import { APP_STORE_URL, PLAY_STORE_URL } from "./ProfileCard";
import { SiteNav } from "./SiteNav";
import { HandleShowcase, ThemeCard } from "./HandleShowcase";
import { PortableSection } from "./PortableSection";

// ─────────────────────────────────────────────────────────────────────────
// Faithful port of the home redesign mockup (nacho-home-redesign/Home.dc.html).
// Warm-cream theme, Inter. Values (colors, sizes, spacing, radii, shadows) are
// copied from the mockup's inline styles; the hero/record animations port the
// mockup's DCLogic class to React state.
// ─────────────────────────────────────────────────────────────────────────

const CARD_SHADOW = "0 1px 2px rgba(70, 45, 20, 0.05), 0 10px 28px rgba(70, 45, 20, 0.06)";
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

// The 8-point "seal" badge (two rounded squares, one rotated 45°, white check).
function Seal({ size = 16, fill, check = 2 }: { size?: number; fill: string; check?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ flex: `0 0 ${size}px` }}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" />
      <path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth={check} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LogoMark() {
  // The letters sitting on the orange chip (a, c, inner notch) are always white
  // so they read against it; the outer letters (n, o) use currentColor.
  const notch = "#ffffff";
  return (
    <svg width="56" height="32" viewBox="0 0 245 140" fill="none" role="img" aria-label="nacho" xmlns="http://www.w3.org/2000/svg">
      <path d="M36.239 21.244C31.0838 9.82436 41.3339 -2.52292 53.5024 0.448335L179.208 31.1425C190.465 33.8911 194.511 47.8102 186.482 56.1681L110.391 135.379C103.02 143.052 90.2317 140.848 85.8535 131.149L36.239 21.244Z" fill="#FF7B00" />
      <path d="M5.9383 50.729C7.25191 50.729 8.56535 51.0452 10.2993 52.6219L31.8453 71.9672V51.3083H41.7776V80.4304C41.7774 85.1086 38.9388 87.0528 35.7859 87.0528C34.4198 87.0528 33.1062 86.738 31.4249 85.1613L9.87892 65.816V86.4748H0V57.3007C0 52.6222 2.83786 50.729 5.9383 50.729Z" fill="currentColor" />
      <path d="M135.944 60.455H119.653C113.768 60.4552 109.354 63.9764 109.354 69.0224C109.354 74.0162 113.715 77.4334 119.653 77.4336H142.933L135.944 86.4748H119.653C107.462 86.4746 98.4756 78.7477 98.4756 68.5499C98.4756 58.2468 107.462 51.3085 119.653 51.3083H142.933L135.944 60.455Z" fill={notch} />
      <path d="M157.64 63.7656H178.555V51.3083H189.38V86.4748H178.555V72.9123H157.64V86.4748H146.709V51.3083H157.64V63.7656Z" fill={notch} />
      <path fillRule="evenodd" clipRule="evenodd" d="M219.304 87.0528C202.173 87.0527 193.608 81.4284 193.608 68.8649C193.608 56.3016 202.173 50.7291 219.304 50.729C236.435 50.7291 245 56.3016 245 68.8649C245 81.4284 236.435 87.0527 219.304 87.0528ZM204.433 68.8649C204.433 61.2956 208.374 59.8757 219.304 59.8757C230.234 59.8757 234.175 61.2956 234.175 68.8649C234.175 76.4345 230.234 77.9061 219.304 77.9061C208.374 77.9061 204.433 76.4345 204.433 68.8649Z" fill="currentColor" />
      <path fillRule="evenodd" clipRule="evenodd" d="M48.7224 77.8447L65.1481 54.6723C66.589 52.6647 68.6812 50.7314 71.9792 50.7314C75.2771 50.7314 77.3693 52.6647 78.8102 54.6723L95.2359 77.8447C97.8025 81.4653 95.2145 86.4748 90.7775 86.4748H53.1809C48.7438 86.4748 46.1558 81.4653 48.7224 77.8447ZM61.8707 77.4336L71.9792 63.1355L82.0876 77.4336H61.8707Z" fill={notch} />
    </svg>
  );
}

// Small record-row icons used in the hero card + feature tiles.
const IconBolt = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M13.5 2L5 13.5h5.5L9.5 22 19 10h-6z" /></svg>
);
const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M5 4l14 16M19 4L5 20" /></svg>
);
const IconGlobe = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>
);
const IconKey = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4" /><path d="M11 12l8.5-8.5M16 7l3 3" /></svg>
);

type RowVis = {
  on: boolean;
  dim: boolean;
  z: number;
  t: string;
  s: string;
  o: number;
  sealScale: string;
  val: string;
  chars: { ch: string; pad: string; color: string; delay: string }[];
};

export default function Home() {
  const router = useRouter();
  const [value, setValue] = useState("");

  // Hero card: auto-cycle highlight through rows [0,1,2] then settle; stops on
  // the first scroll / pointer interaction. Hover overrides the auto highlight.
  const [auto, setAuto] = useState(-1);
  const [hover, setHover] = useState<number | null>(null);

  // Hero deck: card 0 is the alice card, 1–6 are theme cards. `ord[0]` is the
  // front; clicking a visible back card brings it forward (the stack reshuffles).
  const [ord, setOrd] = useState<number[]>([0, 1, 3, 4, 5, 2, 6]);
  const SLOT = [{ x: 0, y: 0, r: 0 }, { x: -150, y: -26, r: -11 }, { x: 146, y: 22, r: 10 }];
  const DECK_GLOW = ["#FFC98F", "#39FF14", "#AEB8F0", "#FFD25A", "#F2A93B", "#7C6CF8", "#8FD3B4"];
  const deckCard = (j: number) => {
    const p = ord.indexOf(j);
    const sl = SLOT[p] ?? { x: 0, y: 14, r: 0 };
    const big = j === 0;
    const s = p === 0 ? (big ? 1 : 1.13) : p < 3 ? (big ? 0.97 : 1.1) : 0.8;
    const style = {
      "--x": `${sl.x}px`, "--y": `${sl.y}px`, "--r": `${sl.r}deg`, "--s": s,
      zIndex: p === 0 ? 5 : p < 3 ? 3 : 1, opacity: p < 3 ? 1 : 0,
      pointerEvents: (p < 3 ? "auto" : "none") as CSSProperties["pointerEvents"],
      cursor: p === 0 ? "default" : "pointer",
    } as CSSProperties;
    const pick = () => { if (ord[0] === j) return; setOrd([j, ...ord.filter((v) => v !== j)]); };
    return { style, pick };
  };
  const DECK_THEMES: { handle: string; record: Parameters<typeof ThemeCard>[0]["record"] }[] = [
    { handle: "buffrr@bitcoin", record: { v: 1, base: "terminal" } },
    { handle: "mike@bitcoin", record: { v: 1, base: "nacho" } },
    { handle: "curious@bitcoin", record: { v: 1, base: "pop" } },
    { handle: "satoshi@bitcoin", record: { v: 1, base: "amber" } },
    { handle: "andrew@bitcoin", record: { v: 1, base: "nacho", bg: "dusk", font: "lexend", links: { shape: "round", style: "fill" }, pay: "#FFD25A", picture: { ring: true } } },
    { handle: "tabconf@bitcoin", record: { v: 1, base: "nacho", bg: "#CFE8DC", links: { style: "hard", icons: "outline" } } },
  ];
  const heroDone = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // "What you get": records fill in one-by-one once the section scrolls into
  // view; a tile can be picked to highlight its matching record.
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const filling = useRef(false);

  function go(raw: string) {
    const handle = raw.trim().toLowerCase();
    if (handle) router.push(`/${handle}`);
  }

  const stopHero = () => {
    if (heroDone.current) return;
    heroDone.current = true;
    timers.current.forEach(clearTimeout);
    setAuto(-1);
  };

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.addEventListener("scroll", stopHero, { passive: true });

    if (reduce) {
      heroDone.current = true;
      filling.current = true;
      setStep(4);
      return () => window.removeEventListener("scroll", stopHero);
    }

    // Hero auto-cycle: 0 → 1 → 2 → off, 2.4s apart, starting at 1.2s.
    const order = [0, 1, 2, -1];
    let k = -1;
    const tick = () => {
      if (heroDone.current) return;
      k += 1;
      const f = order[k];
      setAuto(f);
      if (f === -1) {
        heroDone.current = true;
        return;
      }
      timers.current.push(setTimeout(tick, 2400));
    };
    timers.current.push(setTimeout(tick, 1200));

    // Fill the "what you get" records when the section enters view.
    const fill = () => {
      if (filling.current) return;
      filling.current = true;
      const next = () => {
        setStep((n) => {
          const v = n + 1;
          if (v < 4) timers.current.push(setTimeout(next, 1100));
          return v;
        });
      };
      timers.current.push(setTimeout(next, 300));
    };
    const el = document.getElementById("what");
    let io: IntersectionObserver | undefined;
    if (el && "IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (es) => {
          if (es.some((e) => e.isIntersecting)) {
            fill();
            io?.disconnect();
          }
        },
        { threshold: 0.35 },
      );
      io.observe(el);
    } else {
      fill();
    }

    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener("scroll", stopHero);
      io?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hero row visual state (ports renderVals.row()).
  const heroRow = (i: number, handle: string | null): RowVis => {
    const on = hover !== null ? hover === i : auto === i;
    const dim = hover === null && auto !== -1 && !on;
    return {
      on,
      dim,
      z: on ? 2 : 1,
      t: on ? "scale(1.045)" : "scale(1)",
      s: on
        ? "0 14px 34px 0 rgba(70, 45, 20, 0.15), 0 0 0 1px rgba(70, 45, 20, 0.05)"
        : "0 0 0 0 rgba(70, 45, 20, 0)",
      o: dim ? 0.45 : 1,
      sealScale: on ? "scale(1.16)" : "scale(1)",
      val: on ? "#1C1917" : "#6F6860",
      chars: Array.from(handle || "").map((ch, j) => ({
        ch,
        pad: on ? "2.5px" : "0px",
        color: on ? "#1C1917" : "#6F6860",
        delay: on ? `${j * 35}ms` : "0ms",
      })),
    };
  };

  const active = picked !== null ? picked : step - 1;
  const tile = (i: number) => ({
    bg: active === i ? "#FBF6EF" : "rgba(251, 246, 239, 0)",
    pressed: active === i,
    pick: () => {
      timers.current.forEach(clearTimeout);
      filling.current = true;
      setStep(4);
      setPicked(i);
    },
  });
  const rec = (i: number): CSSProperties => ({
    opacity: i < step ? 1 : 0,
    transform: i < step ? "translateY(0px)" : "translateY(8px)",
    background: active === i ? "#FFFFFF" : "rgba(255, 255, 255, 0)",
    boxShadow:
      active === i
        ? "0 1px 2px 0 rgba(70, 45, 20, 0.06), 0 8px 20px 0 rgba(70, 45, 20, 0.07)"
        : "0 0 0 0 rgba(70, 45, 20, 0)",
  });

  const hx = heroRow(0, "@alice");
  const hn = heroRow(1, null);
  const hw = heroRow(2, "alice.com");

  const rowCharSpan = (r: RowVis) => (
    <span aria-hidden="true" style={{ marginLeft: "auto", display: "inline-flex", fontSize: 14, whiteSpace: "nowrap" }}>
      {r.chars.map((c, j) => (
        <span
          key={j}
          style={{
            display: "inline-block",
            padding: `0 ${c.pad}`,
            color: c.color,
            transition: `padding 0.5s ${EASE} ${c.delay}, color 0.5s ease ${c.delay}`,
          }}
        >
          {c.ch}
        </span>
      ))}
    </span>
  );

  const heroRowStyle = (r: RowVis): CSSProperties => ({
    position: "relative",
    zIndex: r.z,
    display: "flex",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    margin: "0 4px",
    padding: "0 6px 0 8px",
    borderRadius: 14,
    background: "#FFFFFF",
    transform: r.t,
    boxShadow: r.s,
    opacity: r.o,
    transition: `transform 0.7s ${EASE}, box-shadow 0.7s ease, opacity 0.7s ease`,
  });

  const CONTENT: CSSProperties = {
    width: "100%",
    maxWidth: 1080,
    margin: "0 auto",
    boxSizing: "border-box",
  };

  // Close the "How it works" video on Escape.
  useEffect(() => {
    if (!videoOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVideoOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [videoOpen]);

  return (
    <div
      className="lp-home"
      onPointerDown={stopHero}
      onWheel={stopHero}
      style={{
        minHeight: "100vh",
        boxSizing: "border-box",
        background: "linear-gradient(180deg, #FDF0E1 0px, #F6F2EC 640px)",
        color: "#1C1917",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <SiteNav
        links={[
          { label: "What you get", href: "#what" },
          { label: "Why it's yours", href: "#own" },
          { label: "Pricing", href: "/pricing" },
          { label: "Sign in", href: "/app" },
        ]}
        cta={{ label: "Sign up", href: "/pricing" }}
      />

      <main style={{ display: "flex", flexDirection: "column", gap: 112, padding: "40px 0 112px" }}>
        {/* ── Hero ──────────────────────────────────────────────────────── */}
        <section style={{ ...CONTENT, padding: "0 24px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "48px 64px", isolation: "isolate" }}>
          <div style={{ flex: "1 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 24 }}>
            <h1 style={{ margin: 0, maxWidth: 430, fontSize: 80, lineHeight: 1.04, fontWeight: 700, letterSpacing: "-0.04em" }}>One name. Really you.</h1>
            <p style={{ margin: 0, fontSize: 19, lineHeight: 1.5, color: "#3D3833", maxWidth: 480 }}>Link your accounts and prove each one is yours. No more fakes.</p>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 24px" }}>
              <a href="/pricing" style={{ display: "inline-flex", alignItems: "center", height: 56, padding: "0 28px", borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 17, fontWeight: 600, textDecoration: "none" }}>Sign up</a>
              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                style={{ display: "inline-flex", alignItems: "center", gap: 9, minHeight: 44, border: 0, background: "transparent", font: "inherit", fontSize: 16, fontWeight: 600, color: "#1C1917", cursor: "pointer", padding: 0 }}
              >
                <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="#FF7B00"><path d="M8 5v14l11-7z" /></svg>
                How it works
              </button>
            </div>
            <p style={{ margin: "-8px 0 0", fontSize: 14, color: "#6F6860" }}>No email needed.</p>
            <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px" }}>
              <form
                style={{ flex: "0 1 300px", minWidth: 0, display: "flex", alignItems: "center", gap: 8, height: 52, padding: "0 4px 0 16px", boxSizing: "border-box", background: "#FFFFFF", borderRadius: 999, boxShadow: "0 1px 2px rgba(70, 45, 20, 0.06), 0 6px 18px rgba(70, 45, 20, 0.06)" }}
                onSubmit={(e) => { e.preventDefault(); go(value); }}
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2" strokeLinecap="round" style={{ flex: "0 0 18px" }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                <input
                  type="text"
                  aria-label="Look up a handle"
                  placeholder="Look up a handle"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  style={{ flex: "1 1 auto", minWidth: 0, height: 44, border: 0, outline: 0, background: "transparent", font: "inherit", fontSize: 15, color: "#1C1917" }}
                />
                <button type="submit" aria-label="Look up" style={{ flex: "0 0 44px", height: 44, border: 0, borderRadius: "50%", background: "#F6F2EC", color: "#1C1917", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
              </form>
              <span style={{ fontSize: 14, color: "#6F6860" }}>Try <a href="/buffrr@bitcoin" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600, color: "#1C1917" }}>buffrr@bitcoin</a></span>
            </div>
          </div>

          {/* Hero deck — the alice card up front, theme cards behind it. Click a
              back card to bring it forward; the stack reshuffles. */}
          <div className="hstack" aria-label="Example pages — click one to bring it forward">
            <div className="hglow" aria-hidden style={{ backgroundColor: DECK_GLOW[ord[0]] }} />
            <div className="hcard" onClick={deckCard(0).pick} style={deckCard(0).style}>
              <div className="hfloat">
                <div className="hbf2" style={{ width: 280, boxSizing: "border-box", background: "#FFFFFF", borderRadius: 32, boxShadow: "0 2px 4px rgba(70, 45, 20, 0.05), 0 28px 64px rgba(70, 45, 20, 0.12)", padding: "28px 8px 8px", display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div aria-hidden="true" style={{ width: 72, height: 72, borderRadius: "50%", background: "linear-gradient(160deg, #9BA7E4 0%, #7785D2 100%)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 27, fontWeight: 600, letterSpacing: "-0.03em" }}>al</div>
                  <p style={{ margin: "14px 0 0", fontSize: 22, fontWeight: 700, letterSpacing: "-0.03em" }}>alice@bitcoin</p>
                  <div style={{ marginTop: 6, display: "inline-flex", alignItems: "center", gap: 5, color: "#197A43", fontSize: 14, fontWeight: 600 }}><Seal fill="#23995A" /> Sovereign</div>
                  <div style={{ alignSelf: "stretch", marginTop: 20, display: "flex", flexDirection: "column" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 60, margin: "0 2px 8px", padding: "0 10px", borderRadius: 18, background: "#FBF6EF" }}>
                      <span aria-hidden="true" style={{ flex: "0 0 34px", height: 34, borderRadius: "50%", background: "#E66C1A", display: "flex", alignItems: "center", justifyContent: "center" }}><IconBolt /></span>
                      <span style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                        <span style={{ fontSize: 15, fontWeight: 600 }}>Pay alice</span>
                        <span style={{ fontSize: 13, color: "#6F6860" }}>Opens your wallet</span>
                      </span>
                    </div>
                    <div onMouseEnter={() => setHover(0)} onMouseLeave={() => setHover(null)} style={heroRowStyle(hx)}>
                      <span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#111111", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconX /></span>
                      <span style={{ fontSize: 15, fontWeight: 500 }}>X</span>
                      {rowCharSpan(hx)}
                      <span style={{ display: "inline-flex", transform: hx.sealScale, transition: `transform 0.7s ${EASE} 0.35s` }}>
                        <span style={{ display: "inline-flex", animation: "nachoPop 0.4s 0.5s both" }}><Seal size={20} fill="#E66C1A" /></span>
                      </span>
                    </div>
                    <div aria-hidden="true" style={{ height: 1, background: "#F1ECE5", marginLeft: 50 }} />
                    <div onMouseEnter={() => setHover(1)} onMouseLeave={() => setHover(null)} style={heroRowStyle(hn)}>
                      <span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#8B5CF6", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, lineHeight: 1 }}>n</span>
                      <span style={{ fontSize: 15, fontWeight: 500 }}>Nostr</span>
                      <span style={{ marginLeft: "auto", fontSize: 14, color: hn.val, transition: "color 0.7s ease", whiteSpace: "nowrap" }}>npub1sn0w…jdv9</span>
                      <span style={{ display: "inline-flex", transform: hn.sealScale, transition: `transform 0.7s ${EASE} 0.35s` }}>
                        <span style={{ display: "inline-flex", animation: "nachoPop 0.4s 0.65s both" }}><Seal size={20} fill="#E66C1A" /></span>
                      </span>
                    </div>
                    <div aria-hidden="true" style={{ height: 1, background: "#F1ECE5", marginLeft: 50 }} />
                    <div onMouseEnter={() => setHover(2)} onMouseLeave={() => setHover(null)} style={heroRowStyle(hw)}>
                      <span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#5B8DEF", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconGlobe /></span>
                      <span style={{ fontSize: 15, fontWeight: 500 }}>Website</span>
                      {rowCharSpan(hw)}
                      <span style={{ display: "inline-flex", transform: hw.sealScale, transition: `transform 0.7s ${EASE} 0.35s` }}>
                        <span style={{ display: "inline-flex", animation: "nachoPop 0.4s 0.8s both" }}><Seal size={20} fill="#E66C1A" /></span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {DECK_THEMES.map((t, idx) => {
              const d = deckCard(idx + 1);
              return (
                <div key={idx} className="hcard" onClick={d.pick} style={d.style}>
                  <div className="hfloat"><ThemeCard handle={t.handle} record={t.record} /></div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Look who's here (theme carousel) ──────────────────────────── */}
        <HandleShowcase contentStyle={CONTENT} />

        {/* ── Proof, not just links ─────────────────────────────────────── */}
        <section id="verified" style={{ ...CONTENT, padding: "0 24px" }}>
          <div style={{ boxSizing: "border-box", borderRadius: 28, background: "#FFFFFF", boxShadow: CARD_SHADOW, padding: "40px 28px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "32px 56px" }}>
            <div style={{ flex: "1 1 340px", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Proof, not just links.</h2>
              <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>Anyone can type a username onto a page. Here an account shows as verified only when it points back at you, and visitors can check every proof themselves.</p>
            </div>
            <div style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", padding: "24px 16px", borderRadius: 20, background: "#FBF6EF", display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <span style={{ flex: "0 1 auto", minWidth: 0, display: "inline-flex", alignItems: "center", gap: 5, height: 36, padding: "0 12px 0 8px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 0 0 1px #EDE5DA", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}><Seal fill="#23995A" /> alice@bitcoin</span>
                <span aria-hidden="true" style={{ flex: "1 1 40px", minWidth: 40, display: "flex", alignItems: "center" }}>
                  <span style={{ flex: "1 1 0", height: 2, borderRadius: 2, background: "#E66C1A", transformOrigin: "left center", animation: "nachoGrow 0.5s 1.2s both ease-out" }} />
                  <span style={{ display: "inline-flex", animation: "nachoPop 0.4s 1.65s both" }}><Seal size={26} fill="#E66C1A" /></span>
                  <span style={{ flex: "1 1 0", height: 2, borderRadius: 2, background: "#E66C1A", transformOrigin: "right center", animation: "nachoGrow 0.5s 1.2s both ease-out" }} />
                </span>
                <span style={{ flex: "0 1 auto", minWidth: 0, display: "inline-flex", alignItems: "center", height: 36, padding: "0 12px", borderRadius: 999, background: "#FFFFFF", boxShadow: "0 0 0 1px #EDE5DA", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>@alice on X</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14, lineHeight: 1.45, color: "#3D3833" }}>
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 16px", marginTop: 2 }}><path d="M4 12h15M13.5 6.5L19 12l-5.5 5.5" /></svg><span>alice@bitcoin lists @alice as its X account.</span></div>
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 16px", marginTop: 2 }}><path d="M20 12H5M10.5 6.5L5 12l5.5 5.5" /></svg><span>@alice posted a proof on X that names alice@bitcoin.</span></div>
              </div>
            </div>
          </div>
        </section>

        {/* ── A link in bio like no other (interactive) ─────────────────── */}
        <section id="what" style={{ ...CONTENT, padding: "0 24px", display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 620 }}>
            <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>More than a pretty page.</h2>
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>People can find you, pay you and check it&apos;s really you. And it&apos;s yours.</p>
          </div>
          <div style={{ boxSizing: "border-box", borderRadius: 28, background: "#FFFFFF", boxShadow: CARD_SHADOW, padding: 12, display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: "12px 24px" }}>
            <div style={{ flex: "1 1 320px", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 4 }}>
              <FeatureTile t={tile(0)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: "50%", background: "#E66C1A", display: "flex", alignItems: "center", justifyContent: "center" }}><IconBolt /></span>} title="Get paid" body="People pay you by name, straight to your own wallet." />
              <FeatureTile t={tile(1)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#8B5CF6", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, lineHeight: 1 }}>@</span>} title="Your socials" body="Every account you have in one place, each one proven to be yours." />
              <FeatureTile t={tile(2)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#1C1917", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconKey /></span>} title="Your keys" body="Publish the public keys people need to verify you, encrypt to you, or let you in." />
              <FeatureTile t={tile(3)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#5B8DEF", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconGlobe /></span>} title="Your site" body="A website, a note, or anything else you want people to find." />
            </div>
            <div style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", borderRadius: 20, background: "#FBF6EF", padding: "28px 12px 12px", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: "50%", background: "linear-gradient(160deg, #9BA7E4 0%, #7785D2 100%)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21, fontWeight: 600, letterSpacing: "-0.03em" }}>al</div>
              <p style={{ margin: "12px 0 0", fontSize: 19, fontWeight: 700, letterSpacing: "-0.03em" }}>alice@bitcoin</p>
              <div style={{ marginTop: 4, display: "inline-flex", alignItems: "center", gap: 5, color: "#197A43", fontSize: 13, fontWeight: 600 }}><Seal fill="#23995A" /> Sovereign</div>
              <div style={{ alignSelf: "stretch", marginTop: 16, display: "flex", flexDirection: "column", gap: 4 }}>
                <RecordCategory style={rec(0)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: "50%", background: "#E66C1A", display: "flex", alignItems: "center", justifyContent: "center" }}><IconBolt /></span>} label="Payments" tags={["Bitcoin", "Lightning", "Silent Payments", "Liquid", "Ark"]} />
                <RecordCategory style={rec(1)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#8B5CF6", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, lineHeight: 1 }}>@</span>} label="Socials" tags={["Nostr", "X", "Bluesky", "Instagram", "Mastodon", "GitHub", "Telegram"]} />
                <RecordCategory style={rec(2)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#1C1917", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconKey /></span>} label="Keys" tags={["PGP", "SSH", "age", "DID"]} />
                <RecordCategory style={rec(3)} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#5B8DEF", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconGlobe /></span>} label="Site" tags={["Website", "Note", "Tor", "Hyper"]} />
              </div>
            </div>
          </div>
        </section>

        {/* ── Ownership ─────────────────────────────────────────────────── */}
        <section id="own" style={{ ...CONTENT, padding: "0 24px", display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 620 }}>
            <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Every username you have is borrowed.</h2>
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>Change platforms, break a rule, or watch a company shut down, and the name goes with it. Add a handle and your name stays yours for good.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            <div style={{ flex: "1 1 300px", minWidth: 0, boxSizing: "border-box", borderRadius: 24, background: "#EFE9E1", padding: "28px 24px", display: "flex", flexDirection: "column", gap: 18 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "#5C554E" }}>A username</h3>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14, fontSize: 16, lineHeight: 1.4, color: "#5C554E" }}>
                {["Lives on somebody's server", "Can be suspended, reclaimed or renamed", "Disappears if the company does", "Not your keys, not your name"].map((t) => (
                  <li key={t} style={{ display: "flex", gap: 12 }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2.2" strokeLinecap="round" style={{ flex: "0 0 20px", marginTop: 1 }}><path d="M6 12h12" /></svg>{t}</li>
                ))}
              </ul>
            </div>
            <div style={{ flex: "1 1 300px", minWidth: 0, boxSizing: "border-box", borderRadius: 24, background: "#FFFFFF", boxShadow: CARD_SHADOW, padding: "28px 24px", display: "flex", flexDirection: "column", gap: 18 }}>
              <h3 style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15, fontWeight: 600, color: "#197A43" }}><Seal size={18} fill="#23995A" /> <span>A Spaces handle</span></h3>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14, fontSize: 16, lineHeight: 1.4, fontWeight: 500 }}>
                {["Lives on keys only you hold", "Can't be closed or taken down, not even by us", "Ownership anchored in Bitcoin", "No account, no email, no sign-in"].map((t) => (
                  <li key={t} style={{ display: "flex", gap: 12 }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#23995A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 20px", marginTop: 1 }}><path d="M5.5 12.5l4.5 4.5 8.5-9.5" /></svg>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── Your page doesn't live with us (portability) ──────────────── */}
        <PortableSection contentStyle={CONTENT} />

        {/* ── How it works ──────────────────────────────────────────────── */}
        <section id="how" style={{ ...CONTENT, padding: "0 24px", display: "flex", flexDirection: "column", gap: 40 }}>
          <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Three steps, then it&apos;s yours.</h2>
          <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 16 }}>
            {[
              { n: "1", h: "Sign up", p: "Create your account with a passkey — one tap, no email and no password." },
              { n: "2", h: "Claim your name", p: "Add a handle like you@bitcoin for a single $25 payment. No renewals, ever." },
              { n: "3", h: "Prove your accounts", p: "Link your socials, site and payments. Each one you prove shows as verified." },
            ].map((s) => (
              <li key={s.n} style={{ flex: "1 1 260px", minWidth: 0, boxSizing: "border-box", background: "#FFFFFF", borderRadius: 24, boxShadow: CARD_SHADOW, padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
                <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: "50%", background: "#F6F2EC", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 700 }}>{s.n}</span>
                <h3 style={{ margin: "6px 0 0", fontSize: 19, fontWeight: 600, letterSpacing: "-0.02em" }}>{s.h}</h3>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#3D3833" }}>{s.p}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ── CTA ───────────────────────────────────────────────────────── */}
        <section id="get" style={{ ...CONTENT, padding: "0 24px" }}>
          <div style={{ boxSizing: "border-box", borderRadius: 32, background: "#1C1917", color: "#FFFFFF", padding: "48px 32px", overflow: "hidden", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "40px 56px" }}>
            <div style={{ flex: "1 1 340px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
              <h2 style={{ margin: 0, fontSize: "clamp(32px, 4.5vw, 48px)", lineHeight: 1.08, fontWeight: 700, letterSpacing: "-0.04em" }}>Take your name with you.</h2>
              <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#D6CFC7" }}>A name of your own is a single $25 payment, with no renewal and no expiry.</p>
              <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 12 }}>
                <a href="/pricing" style={{ display: "inline-flex", alignItems: "center", height: 52, padding: "0 26px", borderRadius: 999, background: "#FFFFFF", color: "#1C1917", fontSize: 16, fontWeight: 600, textDecoration: "none" }}>Get started</a>
                <a href="/app" style={{ display: "inline-flex", alignItems: "center", height: 52, padding: "0 26px", borderRadius: 999, background: "transparent", color: "#FFFFFF", fontSize: 16, fontWeight: 600, textDecoration: "none", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.35)" }}>Sign in</a>
              </div>
              <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 14px", fontSize: 14, color: "#D6CFC7" }}>
                <span>Prefer mobile? Get the app for</span>
                <a href={APP_STORE_URL} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "#FFFFFF", fontWeight: 600, textDecoration: "underline" }}>iPhone</a>
                <a href={PLAY_STORE_URL} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "#FFFFFF", fontWeight: 600, textDecoration: "underline" }}>Android</a>
              </div>
            </div>
            <div style={{ flex: "0 1 360px", minWidth: 0, alignSelf: "flex-end", height: 520, margin: "0 auto -48px", overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/redesign/app-profile.png" alt="The nacho app showing the alice@bitcoin profile" style={{ display: "block", width: "100%" }} />
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer style={{ ...CONTENT, marginTop: "auto", padding: "0 24px 48px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px 32px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ display: "inline-flex", color: "#1C1917" }}><LogoMark /></span>
          <p style={{ margin: 0, fontSize: 13, color: "#6F6860" }}>Handles on the Spaces protocol · © 2026 Impervious Inc</p>
        </div>
        <nav aria-label="Footer" style={{ display: "flex", flexWrap: "wrap", gap: "0 4px", fontSize: 14, fontWeight: 500 }}>
          {[
            { href: "/registry", label: "Registry" },
            { href: "/privacy", label: "Privacy" },
            { href: "/terms", label: "Terms" },
            { href: "mailto:support@impervious.com", label: "Support" },
            { href: "https://spacesprotocol.org", label: "Spaces protocol" },
          ].map((l) => (
            <a key={l.label} href={l.href} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 10px", textDecoration: "none", color: "#3D3833" }}>{l.label}</a>
          ))}
        </nav>
      </footer>

      {/* "How it works" video lightbox */}
      {videoOpen && (
        <div
          onClick={() => setVideoOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(20, 14, 8, 0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, animation: "nachoRise 0.2s both" }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ position: "relative", width: "100%", maxWidth: 880 }}>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setVideoOpen(false)}
              style={{ position: "absolute", top: -44, right: 0, width: 36, height: 36, borderRadius: "50%", border: 0, background: "rgba(255,255,255,0.14)", color: "#FFFFFF", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video
              src="/nacho-how-it-works.mp4"
              controls
              autoPlay
              playsInline
              style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 20, display: "block", background: "#000", boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function FeatureTile({ t, icon, title, body }: { t: { bg: string; pressed: boolean; pick: () => void }; icon: React.ReactNode; title: string; body: string }) {
  return (
    <button type="button" onClick={t.pick} onMouseEnter={t.pick} aria-pressed={t.pressed} style={{ display: "flex", alignItems: "flex-start", gap: 14, width: "100%", boxSizing: "border-box", padding: 16, border: 0, borderRadius: 18, background: t.bg, color: "inherit", font: "inherit", textAlign: "left", cursor: "pointer", transition: "background 0.3s ease" }}>
      {icon}
      <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em" }}>{title}</span>
        <span style={{ fontSize: 15, lineHeight: 1.45, color: "#3D3833" }}>{body}</span>
      </span>
    </button>
  );
}

function RecordCategory({ style, icon, label, tags }: { style: CSSProperties; icon: React.ReactNode; label: string; tags: string[] }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: 12, borderRadius: 16, transition: `opacity 0.6s ease, transform 0.6s ${EASE}, background 0.3s ease, box-shadow 0.3s ease`, ...style }}>
      {icon}
      <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
        <span style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12.5, fontWeight: 500, color: "#3D3833" }}>
          {tags.map((tag) => (
            <span key={tag} style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 10px", borderRadius: 999, background: "#EFE9E1" }}>{tag}</span>
          ))}
        </span>
      </span>
    </div>
  );
}
