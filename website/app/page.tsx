"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import "./home2.css";
import { HOME_HTML } from "./homeMarkup";
import { initHome } from "./homeAnim";
import { normalizeHandle } from "@/lib/peek";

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
// A real hero lookup resolves IN PLACE: we reuse the actual profile page
// (ProfilePage → resolve + the avatar-drop loader + ProfileView) mounted over the
// hidden hero, and sync the URL with history so it's shareable and Back returns
// to the hero — no full navigation, and the profile is never re-implemented here.
export default function Home() {
  // The keyname currently resolved in place (null = showing the hero).
  const [resolved, setResolved] = useState<string | null>(null);

  useEffect(() => {
    const heroTitle = document.title;
    const show = (kn: string | null) => {
      setResolved(kn);
      document.title = kn ? `${kn} · nacho` : heroTitle;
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
      {/* Kept mounted (just hidden) while a profile is up, so the hero canvas keeps
          its DOM and is instantly back on Back. */}
      <div dangerouslySetInnerHTML={{ __html: HOME_HTML }} style={resolved ? { display: "none" } : undefined} />
      {resolved ? (
        <ProfilePage key={resolved} rawHandle={resolved} handle={normalizeHandle(resolved)} themeQuery={null} />
      ) : null}
    </>
  );
}
