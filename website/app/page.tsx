"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import "./home.css";
import { APP_STORE_URL, PLAY_STORE_URL } from "./ProfileCard";
import { SiteNav } from "./SiteNav";
import { HeroPhone } from "./HeroPhone";
import { ProofSection } from "./ProofSection";
import { PortableSection } from "./PortableSection";
import { StepsSection } from "./StepsSection";

// ─────────────────────────────────────────────────────────────────────────
// Faithful port of the home redesign — the "device frame" variant
// (nacho home hero / HomeFrame.dc.html). Warm-cream theme, Inter. The hero is
// an animated 3D phone (HeroPhone) that tells the key → name → profile → proof
// story; the sections below it (proof, portability, ownership, records, steps,
// CTA) are shared marketing components. Values are copied from the mockup.
// ─────────────────────────────────────────────────────────────────────────

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const MONO = "'IBM Plex Mono', ui-monospace, 'SF Mono', monospace";

// How long the "How it works" explainer runs — public/nacho-how-it-works.mp4 is
// 19s. Keep this in sync if the file is swapped.
const VIDEO_SECONDS = 19;

// TODO: set to the real registered-keyname count before this ships. Placeholder.
const KEYNAMES_REGISTERED = 1000;

// The trust bar under the hero (four columns in the mockup).
const HERO_STATS: { title: string; body: string }[] = [
  { title: `${KEYNAMES_REGISTERED.toLocaleString()}+ keynames registered`, body: "Real names already live on @bitcoin." },
  { title: "Built on the open Spaces protocol", body: "Any app can read your records, not only ours." },
  { title: "Ownership anchored in Bitcoin", body: "Your name lives on keys only you hold." },
  { title: "Can't be taken down", body: "Not by a platform, and not by us." },
];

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

// Small record-row icons used in the feature tiles.
const IconBolt = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M13.5 2L5 13.5h5.5L9.5 22 19 10h-6z" /></svg>
);
const IconGlobe = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>
);
const IconKey = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4" /><path d="M11 12l8.5-8.5M16 7l3 3" /></svg>
);

export default function Home() {
  const router = useRouter();
  const [value, setValue] = useState("");

  // "What you get": records fill in one-by-one once the section scrolls into
  // view; a tile can be picked to highlight its matching record.
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const filling = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  function go(raw: string) {
    const handle = raw.trim().toLowerCase();
    if (handle) router.push(`/${handle}`);
  }

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      filling.current = true;
      setStep(4);
      return;
    }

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

    const localTimers = timers.current;
    return () => {
      localTimers.forEach(clearTimeout);
      io?.disconnect();
    };
  }, []);

  const active = picked !== null ? picked : step - 1;
  const tile = (i: number) => ({
    active: active === i,
    dim: active >= 0 && active !== i,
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

  // One shared content width for the header, hero and every section so their
  // left/right edges line up.
  const CONTENT: CSSProperties = { width: "100%", maxWidth: 1222, margin: "0 auto", boxSizing: "border-box" };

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
        maxWidth={1222}
        logoHeight={54}
        links={[
          { label: "What you get", href: "#what" },
          { label: "Why it's yours", href: "#own" },
          { label: "How it works", href: "#how" },
          { label: "Sign in", href: "/app" },
        ]}
        cta={{ label: "Sign up", href: "/pricing" }}
      />

      <main style={{ display: "flex", flexDirection: "column", gap: 112, padding: "16px 0 112px" }}>
        {/* ── Hero ──────────────────────────────────────────────────────── */}
        <section className="hero" style={{ ...CONTENT, padding: "0 24px", display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "48px 40px", isolation: "isolate" }}>
          <div className="hero-copy" style={{ flex: "1.35 1 560px", maxWidth: 700, minWidth: 0, paddingTop: 90, display: "flex", flexDirection: "column", gap: 36 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 18 }}>
              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 34, padding: "0 14px 0 7px", border: 0, borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px rgba(70, 45, 20, 0.16), 0 2px 8px rgba(70, 45, 20, 0.06)", font: "inherit", fontSize: 13.5, fontWeight: 600, color: "#1C1917", cursor: "pointer" }}
              >
                <span aria-hidden="true" style={{ flex: "0 0 22px", height: 22, borderRadius: "50%", background: "#1C1917", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M7 4.5v15a1 1 0 0 0 1.52.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>
                </span>
                Watch how it works · {VIDEO_SECONDS}s
              </button>
              <h1 style={{ margin: 0, fontSize: "clamp(52px, 8.4vw, 96px)", lineHeight: 0.98, fontWeight: 700, letterSpacing: "-0.05em" }}>One name.<br />Really you.</h1>
            </div>
            <p style={{ margin: 0, fontSize: "clamp(17px, 2.2vw, 20px)", lineHeight: 1.5, color: "#3D3833", maxWidth: "40ch" }}>A keyname like <span style={{ fontFamily: MONO, fontWeight: 500, fontSize: "0.92em" }}>alice@bitcoin</span> is your permanent address online. Whatever platforms come and go, people can always find the real you.</p>

            <div className="hero-lookup" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <label htmlFor="hero-lookup-input" style={{ fontSize: 14, fontWeight: 600, color: "#1C1917" }}>Look up a keyname, or register yours</label>
              <form
                style={{ width: "100%", maxWidth: 500, minWidth: 0, display: "flex", alignItems: "center", gap: 8, height: 60, padding: "0 8px 0 18px", boxSizing: "border-box", background: "#FFFFFF", borderRadius: 999, boxShadow: "inset 0 0 0 1.5px #1C1917, 0 6px 16px rgba(70, 45, 20, 0.06)" }}
                onSubmit={(e) => { e.preventDefault(); go(value); }}
              >
                {/* The keyname glyph (single-zigzag @) — same mark as the app's
                    Keynames tab; ring + swirl paths are the canonical 48-unit form. */}
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 42 42" fill="none" stroke="#6F6860" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 20px" }}>
                  <path d="M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z" />
                  <path d="M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067" />
                </svg>
                <input
                  id="hero-lookup-input"
                  type="text"
                  aria-label="Look up a keyname"
                  placeholder="alice@bitcoin"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  style={{ flex: "1 1 auto", minWidth: 0, height: 44, border: 0, outline: 0, background: "transparent", fontFamily: MONO, fontSize: 16, color: "#1C1917" }}
                />
                <button type="submit" style={{ flex: "0 0 auto", height: 44, padding: "0 22px", border: 0, borderRadius: 999, background: "#1C1917", color: "#FFFFFF", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>Search</button>
              </form>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 14, color: "#6F6860" }}>
                <span>Try a real one:</span>
                {["buffrr@bitcoin", "mike@bitcoin"].map((h) => (
                  <a key={h} href={`/${h}`} style={{ display: "inline-flex", alignItems: "center", height: 36, padding: "0 14px", borderRadius: 999, background: "#FFFFFF", boxShadow: "inset 0 0 0 1px rgba(70, 45, 20, 0.14)", fontFamily: MONO, fontSize: 14, fontWeight: 500, color: "#1C1917", textDecoration: "none" }}>{h}</a>
                ))}
              </div>
            </div>

            <p style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 9, fontSize: 16, fontWeight: 500, color: "#3D3832" }}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D9821E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 18px" }}><circle cx="8" cy="15" r="4.5" /><path d="M11.2 12.8l7.3-7.3M15.5 8.5l2.4 2.4M13 11l2 2" /></svg>
              Sign up with a passkey. No email, no password.
            </p>
          </div>

          {/* The animated 3D phone — key → name → profile → proof. */}
          <HeroPhone />

          {/* Trust bar — full-width row under the hero, same content box. */}
          <div className="hero-stats" style={{ flex: "1 1 100%", width: "100%", borderTop: "1px solid rgba(70, 45, 20, 0.12)", paddingTop: 34, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "28px 32px" }}>
            {HERO_STATS.map((s) => (
              <div key={s.title} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em", color: "#1C1917" }}>{s.title}</h3>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: "#6F6860" }}>{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Proof, not just links ─────────────────────────────────────── */}
        <ProofSection contentStyle={CONTENT} />

        {/* ── More than a pretty page (portability) ─────────────────────── */}
        <PortableSection contentStyle={CONTENT} />

        {/* ── Ownership ─────────────────────────────────────────────────── */}
        <section id="own" style={{ ...CONTENT, padding: "0 24px", display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 620 }}>
            <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Every username you have is borrowed.</h2>
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>Change platforms, break a rule, or watch a company shut down, and the name goes with it. Get a keyname and your name stays yours for good.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 28, padding: "8px 4px" }}>
            <div className="ownc ownL" style={{ position: "relative", flex: "1 1 300px", minWidth: 0, boxSizing: "border-box", borderRadius: 28, background: "#E9E2D8", border: "2px dashed #B9AFA2", padding: "30px 26px", display: "flex", flexDirection: "column", gap: 18 }}>
              <span aria-hidden="true" className="ostamp" style={{ borderColor: "#8A8178", color: "#8A8178", transform: "rotate(7deg)" }}>BORROWED</span>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "#5C554E" }}>A username</h3>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14, fontSize: 16, lineHeight: 1.4, color: "#5C554E" }}>
                {["Lives on somebody's server", "Can be suspended, reclaimed or renamed", "Disappears if the company does", "Not your keys, not your name"].map((t) => (
                  <li key={t} style={{ display: "flex", gap: 12 }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6F6860" strokeWidth="2.2" strokeLinecap="round" style={{ flex: "0 0 20px", marginTop: 1 }}><path d="M6 12h12" /></svg>{t}</li>
                ))}
              </ul>
            </div>
            <div className="ownc ownR" style={{ position: "relative", flex: "1 1 300px", minWidth: 0, boxSizing: "border-box", borderRadius: 28, background: "#050805", color: "#39FF14", fontFamily: "'IBM Plex Mono', ui-monospace, monospace", textShadow: "0 0 8px rgba(57, 255, 20, 0.35)", boxShadow: "0 24px 52px rgba(5, 8, 5, 0.35)", padding: "30px 26px", display: "flex", flexDirection: "column", gap: 18 }}>
              <span aria-hidden="true" className="ostamp" style={{ borderColor: "#39FF14", color: "#39FF14", transform: "rotate(-6deg)" }}>YOURS</span>
              <h3 style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15, fontWeight: 600, color: "#39FF14" }}><Seal size={18} fill="#23995A" /> <span>A keyname</span></h3>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14, fontSize: 16, lineHeight: 1.4, fontWeight: 500 }}>
                {["Lives on keys only you hold", "Can't be closed or taken down, not even by us", "Ownership anchored in Bitcoin", "No account, no email, no sign-in"].map((t) => (
                  <li key={t} style={{ display: "flex", gap: 12 }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#23995A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "0 0 20px", marginTop: 1 }}><path d="M5.5 12.5l4.5 4.5 8.5-9.5" /></svg>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── Make yourself at home (interactive feature tiles) ─────────── */}
        <section id="what" style={{ ...CONTENT, padding: "0 24px", display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 620 }}>
            <h2 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 42px)", lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em" }}>Make yourself at home.</h2>
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: "#3D3833" }}>Your accounts, payments, keys, and website. All in one place, just how you like it.</p>
          </div>
          <div style={{ boxSizing: "border-box", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "32px 56px" }}>
            <div style={{ flex: "1 1 320px", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
              <FeatureTile t={tile(0)} theme={{ bg: "#FFD25A", color: "#111111", border: "2.5px solid #111111", shadow: "0 5px 0 #111111", font: "'Lexend', Inter, sans-serif", body: "#3A2F12" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", width: 28, height: 28, borderRadius: "50%", background: "#111111", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconBolt /></span>} title="Get paid" body="People pay you by name, straight to your own wallet." />
              <FeatureTile t={tile(1)} theme={{ bg: "linear-gradient(160deg, #2A2C5A 0%, #5B2E7A 100%)", color: "#FFFFFF", border: "0 solid transparent", shadow: "0 14px 30px rgba(42, 28, 66, 0.3)", font: "'Lexend', Inter, sans-serif", body: "rgba(255,255,255,0.82)" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", width: 28, height: 28, borderRadius: 8, background: "#FFD25A", color: "#1C1917", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, lineHeight: 1 }}>@</span>} title="Your socials" body="Every account you have in one place, each one proven to be yours." />
              <FeatureTile t={tile(2)} theme={{ bg: "#050805", color: "#39FF14", border: "1.5px solid #39FF14", shadow: "0 14px 30px rgba(5, 8, 5, 0.3)", font: "'IBM Plex Mono', ui-monospace, monospace", body: "#B9FFB3" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", width: 28, height: 28, borderRadius: 8, background: "#0E2A0C", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconKey /></span>} title="Your keys" body="Publish the public keys people need to verify you, encrypt to you, or let you in." />
              <FeatureTile t={tile(3)} theme={{ bg: "radial-gradient(120% 120% at 30% 20%, #2A1806 0%, #130A03 70%)", color: "#F2A93B", border: "1px solid #F2A93B", shadow: "0 14px 30px rgba(19, 10, 3, 0.3)", font: "'IBM Plex Mono', ui-monospace, monospace", body: "#FFC65C" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", width: 28, height: 28, borderRadius: 8, background: "#3A2408", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconGlobe /></span>} title="Your site" body="A website, a note, or anything else you want people to find." />
            </div>
            <div style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", borderRadius: 30, background: "#FFFFFF", boxShadow: "0 0 0 1px rgba(70, 45, 20, 0.06), 0 22px 48px rgba(70, 45, 20, 0.16)", transform: "rotate(2deg)", padding: "28px 12px 12px", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: "50%", background: "linear-gradient(160deg, #9BA7E4 0%, #7785D2 100%)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21, fontWeight: 600, letterSpacing: "-0.03em" }}>al</div>
              <p style={{ margin: "12px 0 0", fontSize: 19, fontWeight: 700, letterSpacing: "-0.03em" }}>alice@bitcoin</p>
              <div style={{ marginTop: 4, display: "inline-flex", alignItems: "center", gap: 5, color: "#197A43", fontSize: 13, fontWeight: 600 }}><Seal fill="#23995A" /> Sovereign</div>
              <div style={{ alignSelf: "stretch", marginTop: 16, display: "flex", flexDirection: "column", gap: 4 }}>
                <RecordCategory style={rec(0)} pill={{ bg: "#FFD25A", color: "#111111" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: "50%", background: "#E66C1A", display: "flex", alignItems: "center", justifyContent: "center" }}><IconBolt /></span>} label="Payments" tags={["Bitcoin", "Lightning", "Silent Payments", "Liquid", "Ark"]} />
                <RecordCategory style={rec(1)} pill={{ bg: "#6D5DF6", color: "#FFFFFF" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#8B5CF6", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, lineHeight: 1 }}>@</span>} label="Socials" tags={["Nostr", "X", "Bluesky", "Instagram", "Mastodon", "GitHub", "Telegram"]} />
                <RecordCategory style={rec(2)} pill={{ bg: "#050805", color: "#39FF14", font: "'IBM Plex Mono', ui-monospace, monospace" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#1C1917", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconKey /></span>} label="Keys" tags={["PGP", "SSH", "age", "DID"]} />
                <RecordCategory style={rec(3)} pill={{ bg: "#2A1806", color: "#F2A93B", font: "'IBM Plex Mono', ui-monospace, monospace" }} icon={<span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: 8, background: "#5B8DEF", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><IconGlobe /></span>} label="Site" tags={["Website", "Note", "Tor", "Hyper"]} />
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ──────────────────────────────────────────────── */}
        <StepsSection contentStyle={CONTENT} />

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
          <p style={{ margin: 0, fontSize: 13, color: "#6F6860" }}>Keynames on the Spaces protocol · © 2026 Impervious Inc</p>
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

type FeatureTheme = { bg: string; color: string; border: string; shadow: string; font: string; body: string };
function FeatureTile({ t, theme, icon, title, body }: { t: { active: boolean; dim: boolean; pick: () => void }; theme: FeatureTheme; icon: React.ReactNode; title: string; body: string }) {
  return (
    <button type="button" onClick={t.pick} onMouseEnter={t.pick} aria-pressed={t.active} style={{ display: "flex", alignItems: "flex-start", gap: 14, width: "100%", boxSizing: "border-box", padding: 18, border: theme.border, borderRadius: 22, background: theme.bg, color: theme.color, boxShadow: theme.shadow, fontFamily: theme.font, textAlign: "left", cursor: "pointer", opacity: t.dim ? 0.5 : 1, transform: t.active ? "translateX(10px) scale(1.035)" : "none", transition: "transform 0.45s cubic-bezier(0.3, 1.5, 0.5, 1), opacity 0.3s ease" }}>
      {icon}
      <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em" }}>{title}</span>
        <span style={{ fontSize: 14.5, lineHeight: 1.45, color: theme.body }}>{body}</span>
      </span>
    </button>
  );
}

function RecordCategory({ style, icon, label, tags, pill }: { style: CSSProperties; icon: React.ReactNode; label: string; tags: string[]; pill: { bg: string; color: string; font?: string } }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: 12, borderRadius: 16, transition: `opacity 0.6s ease, transform 0.6s ${EASE}, background 0.3s ease, box-shadow 0.3s ease`, ...style }}>
      {icon}
      <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
        <span style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12.5, fontWeight: 500 }}>
          {tags.map((tag) => (
            <span key={tag} style={{ display: "inline-flex", alignItems: "center", height: 26, padding: "0 10px", borderRadius: 999, background: pill.bg, color: pill.color, fontFamily: pill.font }}>{tag}</span>
          ))}
        </span>
      </span>
    </div>
  );
}
