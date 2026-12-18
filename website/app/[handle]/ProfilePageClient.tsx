"use client";

import dynamic from "next/dynamic";

// The profile BODY is client-only — exactly like the landing's in-place resolve
// (HomeClient loads ProfilePage the same way). It resolves + anchor-verifies in
// the browser via fabric/WASM, so SSRing it is pointless *and* fragile: rendering
// it on the server pulls the whole client subtree through Next's server render,
// which fails in production. SEO/unfurls don't need it — the <title>/description
// and OG image come from the route's generateMetadata + opengraph-image (server).
const ProfilePage = dynamic(
  () => import("./ProfilePage").then((m) => ({ default: m.ProfilePage })),
  {
    ssr: false,
    // Neutral page background until the chunk mounts (it then paints the avatar
    // loader), so there's no white flash before hydration.
    loading: () => <div style={{ minHeight: "100vh", background: "#F5F5F7" }} />,
  },
);

export default function ProfilePageClient(props: {
  rawHandle: string;
  handle: string | null;
  themeQuery: string | null;
}) {
  return <ProfilePage {...props} />;
}
