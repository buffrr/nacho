import type { Metadata } from "next";
import HomeClient from "./HomeClient";

// Home-specific SEO/unfurl metadata. It lives here (a server component) rather
// than in the root layout so the home can carry its own og:title/og:description
// without those cascading onto every other route — Next doesn't deep-merge
// openGraph, so a root-level og:description would override each page's own. The
// OG image stays the file-based one (app/opengraph-image.tsx), not a static path.
export const metadata: Metadata = {
  title: { absolute: "nacho · One name. Really you." },
  description:
    "A keyname like alice@bitcoin is your permanent address online. Verified accounts, payments and keys under one name you hold. $25 once, no renewals.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "nacho",
    url: "/",
    title: "One name. Really you.",
    description: "One name for your verified accounts, payments and keys. Yours for good.",
  },
  twitter: {
    card: "summary_large_image",
    title: "One name. Really you.",
    description: "One name for your verified accounts, payments and keys. Yours for good.",
  },
};

export default function HomePage() {
  return <HomeClient />;
}
