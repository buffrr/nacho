import type { Metadata } from "next";
import { normalizeHandle } from "@/lib/peek";
import { ProfilePage } from "./ProfilePage";
import "../profile.css";
import "@/lib/theme/theme.css";

type Params = { handle: string };

// SEO + link-unfurl metadata is derived from the keyname alone — no network read.
// The profile BODY resolves client-side (verified in the browser); the OG image
// (opengraph-image.tsx) is a keyname card. See ProfilePage for the rationale.
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { handle: raw } = await params;
  const handle = normalizeHandle(raw) ?? raw;
  const description = "Own your address on the internet.";
  return {
    title: handle,
    description,
    openGraph: { title: handle, description, type: "profile" },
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
    <ProfilePage
      rawHandle={raw}
      handle={handle}
      themeQuery={typeof themeQ === "string" ? themeQ : null}
    />
  );
}
