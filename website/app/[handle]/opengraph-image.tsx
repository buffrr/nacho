import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";
import { keynameAvatarDataUri } from "@/lib/keynameAvatar";

export const runtime = "nodejs";
export const alt = "nacho keyname";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Vendored font (public/fonts) so previews render with ZERO network requests.
// Satori supports woff (not woff2); Inter is the OG headline face. The avatar
// seal is the shared keyname-avatar SVG, embedded as an <img> data-URI so
// next/og rasterises it through resvg (full gradient support) rather than
// Satori's limited inline-SVG path.
// Load the headline font lazily, INSIDE the request — never at module top level.
// Next imports this module to resolve the page's og:image metadata, and on a
// serverless host (Amplify) public/ isn't on the compute filesystem, so a
// top-level readFileSync throws ENOENT and takes down the whole profile page
// render. Try the filesystem (works at build + locally), else fetch the vendored
// font over the CDN. Memoised so repeat image requests don't re-read/re-fetch.
let interFont: Promise<ArrayBuffer | Buffer> | undefined;
function loadInter600(): Promise<ArrayBuffer | Buffer> {
  return (interFont ??= (async (): Promise<ArrayBuffer | Buffer> => {
    try {
      return readFileSync(join(process.cwd(), "public", "fonts", "inter-600.woff"));
    } catch {
      const base = process.env.NACHO_SITE_URL ?? "https://nacho.io";
      return fetch(new URL("/fonts/inter-600.woff", base)).then((r) => r.arrayBuffer());
    }
  })());
}

export default async function Image({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle: raw } = await params;
  let handle = raw;
  try {
    handle = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  handle = handle.toLowerCase();

  // Split name@space so the local part reads white, the @space muted grey.
  const at = handle.indexOf("@");
  const local = at >= 0 ? handle.slice(0, at) : handle;
  const space = at >= 0 ? handle.slice(at) : "";

  const len = handle.length;
  const hSize = len > 28 ? 60 : len > 20 ? 82 : len > 14 ? 108 : 136;

  const avatar = keynameAvatarDataUri(handle, 232);
  const inter600 = await loadInter600();

  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#000000",
          color: "#FFFFFF",
          fontFamily: "Inter",
        }}
      >
        {/* the keyname's own avatar seal */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatar} width={232} height={232} alt="" style={{ display: "block" }} />

        {/* the keyname — local part white, @space muted */}
        <div
          style={{
            display: "flex",
            marginTop: 34,
            fontSize: hSize,
            lineHeight: 1.1,
            fontWeight: 600,
            letterSpacing: hSize * -0.04,
            maxWidth: 1080,
            overflow: "hidden",
          }}
        >
          <span style={{ color: "#FFFFFF" }}>{local}</span>
          {space ? <span style={{ color: "#A1A1A6" }}>{space}</span> : null}
        </div>

        {/* crisp inner hairline */}
        <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.12)" }} />
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Inter", data: inter600, weight: 600, style: "normal" }],
    },
  );
}

