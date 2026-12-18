"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import "./home2.css";
import { HOME_HTML } from "./homeMarkup";
import { initHome } from "./homeAnim";
import { normalizeHandle } from "@/lib/peek";
import { loadSession } from "./app/sessionStore";

// The profile (and its whole subtree — resolve, fabric, ProfileView) is only
// needed if someone actually looks a name up, so keep it out of the landing's
// initial bundle. We warm the chunk on idle (below) so the in-place resolve is
// still instant.
const ProfilePage = dynamic(
  () => import("./[handle]/ProfilePage").then((m) => ({ default: m.ProfilePage })),
  { ssr: false },
);

// The landing page is ported from the design canvas (HomeSplit6). The markup is
// static (server-rendered for SEO via dangerouslySetInnerHTML); the hero canvas
// animation and the "make yourself at home" profile are driven by initHome().
//
// This is the CLIENT half of the route — the server page (page.tsx) owns the
// home's metadata and renders this.
//
// A real hero lookup resolves IN PLACE: we reuse the actual profile page
// (ProfilePage → resolve + the avatar-drop loader + ProfileView) as a fixed
// overlay ON TOP of the hero, and sync the URL with history so it's shareable and
// Back returns to the hero — no full navigation, and the profile is never
// re-implemented here. We overlay rather than hide the hero with display:none,
// because display:none collapses the hero canvas to 0 size and pauses its
// animation (via its IntersectionObserver), leaving it frozen on Back; overlaying
// keeps the hero sized and running underneath, so Back just drops the overlay.
export default function HomeClient() {
  // The keyname currently resolved in place (null = showing the hero).
  const [resolved, setResolved] = useState<string | null>(null);

  useEffect(() => {
    // Reflect signed-in state in the (static, SEO-rendered) nav: a signed-in
    // visitor sees "Open app" → their dashboard, not "Sign in" / "Sign up" (the
    // latter would push them to the pick-a-keyname shop even if they own one).
    try {
      if (loadSession()) {
        const signin = document.getElementById("navSignin");
        const signup = document.getElementById("navSignup");
        if (signin) signin.style.display = "none";
        if (signup) {
          signup.textContent = "Open app";
          signup.setAttribute("href", "/app");
        }
      }
    } catch {
      /* no-op */
    }

    const heroTitle = document.title;
    const show = (kn: string | null) => {
      setResolved(kn);
      document.title = kn ? `${kn} · nacho` : heroTitle;
      // NOTE: we deliberately do NOT toggle body overflow here. Locking it hides
      // the scrollbar, and on browsers that reserve scrollbar width that shifts
      // the viewport — which resizes the hero canvas and makes the grid pop/resize
      // on Back. The overlay itself covers the page and uses overscroll-behavior:
      // contain to stop the background scrolling, so no body lock is needed.
      if (!kn) {
        // Back to the hero → relayout + restart its demo right away (body overflow
        // is already restored above, so the hero measures its real size), then
        // again next frame once the overlay is fully gone — so the grid is never
        // left sized for a stale layout.
        const home = () => (window as unknown as { _kaHome?: () => void })._kaHome?.();
        try { home(); requestAnimationFrame(home); } catch { /* no-op */ }
      }
    };
    const cleanup = initHome((keyname) => {
      const kn = keyname.trim();
      if (!kn) return;
      show(kn);
      // `@` is path-safe, so keep the URL readable: /buffrr@bitcoin, not %40.
      try { window.history.pushState({ nachoResolve: kn }, "", "/" + kn); } catch { /* no-op */ }
      try { window.scrollTo(0, 0); } catch { /* no-op */ }
    });
    // Back / forward within the in-place resolve: "/" → hero, "/<keyname>" → that
    // profile. (A direct load of /<keyname> hits the real route, not this page.)
    const onPop = () => {
      let path = "";
      try { path = decodeURIComponent(window.location.pathname.replace(/^\//, "")); } catch { /* no-op */ }
      show(path.includes("@") ? path : null);
    };
    window.addEventListener("popstate", onPop);
    // Warm the profile chunk after the hero is up, so a lookup resolves instantly
    // without shipping it in the initial bundle.
    const warm = () => { void import("./[handle]/ProfilePage"); };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const warmId = ric ? ric(warm) : window.setTimeout(warm, 1500);
    return () => {
      cleanup();
      window.removeEventListener("popstate", onPop);
      document.title = heroTitle;
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(warmId as number); else clearTimeout(warmId as number);
    };
  }, []);

  return (
    <>
      {/* The hero stays mounted and running the whole time. */}
      <div dangerouslySetInnerHTML={{ __html: HOME_HTML }} />
      {resolved ? (
        // The resolved profile sits ON TOP (fixed, own scroll), so the hero keeps
        // its size + animation underneath and Back just removes this.
        <div style={{ position: "fixed", inset: 0, zIndex: 40, overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", background: "#F5F5F7" }}>
          <ProfilePage key={resolved} rawHandle={resolved} handle={normalizeHandle(resolved)} themeQuery={null} />
        </div>
      ) : null}
    </>
  );
}
