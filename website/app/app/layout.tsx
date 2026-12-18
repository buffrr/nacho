import type { Metadata, Viewport } from "next";

// The installable web-app surface. The manifest + icons are advertised only here
// (not on the marketing pages), so install prompts scope to the app. Kept out of
// search indexes — it's a signed-in tool, not a public page.
export const metadata: Metadata = {
  // `absolute` so the root template "%s · nacho" doesn't make it "nacho · nacho".
  title: { absolute: "nacho" },
  description: "Manage your nacho keynames.",
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "nacho",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f5f5f7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
