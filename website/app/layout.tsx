import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  Instrument_Sans,
  Martian_Mono,
  Inter,
} from "next/font/google";
import "./globals.css";
import "./landing.css";
import "./resolve.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans" });
const mono = Martian_Mono({ subsets: ["latin"], variable: "--font-mono" });
// The redesign (home + profile) is set in Inter.
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });

const SITE = process.env.NACHO_SITE_URL ?? "https://nacho.io";
// App Store Connect app id (adam id) — also used by eas submit.
const APP_STORE_ID = "6755894049";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  // Site-wide fallback (the home sets its own in app/page.tsx; most other pages
  // set their own title too). `default` shows only for a title-less route.
  title: {
    default: "nacho · One name. Really you.",
    template: "%s · nacho",
  },
  description:
    "A keyname like alice@bitcoin is your permanent address online. Verified accounts, payments and keys under one name you hold. $25 once, no renewals.",
  applicationName: "nacho",
  // Smart App Banner: offers "Open in the nacho app" on iOS Safari.
  appleWebApp: { capable: true, title: "nacho" },
  other: { "apple-itunes-app": `app-id=${APP_STORE_ID}` },
  // No og:url here: it would cascade to every route as the apex, mislabeling a
  // shared /pricing (etc.) unfurl. Omitting it lets scrapers use the actual
  // fetched URL, and each page sets an explicit <link rel=canonical> besides.
  openGraph: {
    type: "website",
    siteName: "nacho",
  },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0c" },
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable} ${inter.variable}`}
    >
      <head>
        {/* Redesign accent fonts, loaded site-wide so the literal 'Lexend' /
            'IBM Plex Mono' references in the home + profile pages resolve (Inter
            stays self-hosted via next/font above). Just these two are actually
            rendered — the phone hero's other fonts fall back to the system UI/mono
            fonts, so nothing else is downloaded. Matches lib/theme/fonts.ts. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700;800&family=Lexend:wght@400;500;600;700&family=Onest:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
