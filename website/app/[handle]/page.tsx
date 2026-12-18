import type { Metadata } from "next";
import { normalizeHandle } from "@/lib/peek";
import ProfilePageClient from "./ProfilePageClient";
import "../profile.css";

type Params = { handle: string };

// SEO + link-unfurl metadata is derived from the keyname alone — no network read.
// The profile BODY resolves client-side (verified in the browser); the OG image
// (opengraph-image.tsx) is a keyname card. See ProfilePage for the rationale.
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { handle: raw } = await params;
  const handle = normalizeHandle(raw) ?? raw;
  const description = "Own your address on the internet.";
  // Relative; Next resolves it against metadataBase (the canonical site). Next
  // does NOT deep-merge openGraph, so siteName/url must be restated here or the
  // root's are dropped.
  const path = `/${handle}`;
  return {
    title: handle,
    description,
    alternates: { canonical: path },
    openGraph: { title: handle, description, type: "profile", siteName: "nacho", url: path },
    twitter: { card: "summary_large_image", title: handle, description },
  };
}

export default async function HandlePage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ [k: string]: string | string[] | undefined }>;
}) {
  const { handle: raw } = await params;
  const { theme: themeQ } = await searchParams;
  const handle = normalizeHandle(raw);
  return (
    <ProfilePageClient
      rawHandle={raw}
      handle={handle}
      themeQuery={typeof themeQ === "string" ? themeQ : null}
    />
  );
}
