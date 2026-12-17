"use client";

import { useEffect, useState } from "react";
import "./home2.css";
import { HOME_HTML } from "./homeMarkup";
import { initHome } from "./homeAnim";
import { ProfilePage } from "./[handle]/ProfilePage";
import { normalizeHandle } from "@/lib/peek";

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
    return () => { cleanup(); window.removeEventListener("popstate", onPop); document.title = heroTitle; };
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
