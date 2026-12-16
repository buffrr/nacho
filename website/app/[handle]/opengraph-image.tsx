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
const fontDir = join(process.cwd(), "public", "fonts");
const inter600 = readFileSync(join(fontDir, "inter-600.woff"));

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

        {/* nacho mark — bottom center, white monochrome */}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 44, display: "flex", justifyContent: "center" }}>
          <Mark height={50} ink="#FFFFFF" notch="#131316" />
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

// nacho logo — monochrome. `ink` fills the triangle + wordmark; `notch` is the
// small overlay that reads as the "o" counter against the canvas.
function Mark({ height, ink, notch }: { height: number; ink: string; notch: string }) {
  const width = (height * 245) / 140;
  return (
    <svg width={width} height={height} viewBox="0 0 245 140" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M36.239 21.244C31.0838 9.82436 41.3339 -2.52292 53.5024 0.448335L179.208 31.1425C190.465 33.8911 194.511 47.8102 186.482 56.1681L110.391 135.379C103.02 143.052 90.2317 140.848 85.8535 131.149L36.239 21.244Z" fill={ink} />
      <path d="M5.9383 50.729C7.25191 50.729 8.56535 51.0452 10.2993 52.6219L31.8453 71.9672V51.3083H41.7776V80.4304C41.7774 85.1086 38.9388 87.0528 35.7859 87.0528C34.4198 87.0528 33.1062 86.738 31.4249 85.1613L9.87892 65.816V86.4748H0V57.3007C0 52.6222 2.83786 50.729 5.9383 50.729Z" fill={ink} />
      <path d="M135.944 60.455H119.653C113.768 60.4552 109.354 63.9764 109.354 69.0224C109.354 74.0162 113.715 77.4334 119.653 77.4336H142.933L135.944 86.4748H119.653C107.462 86.4746 98.4756 78.7477 98.4756 68.5499C98.4756 58.2468 107.462 51.3085 119.653 51.3083H142.933L135.944 60.455Z" fill={ink} />
      <path d="M157.64 63.7656H178.555V51.3083H189.38V86.4748H178.555V72.9123H157.64V86.4748H146.709V51.3083H157.64V63.7656Z" fill={ink} />
      <path fillRule="evenodd" clipRule="evenodd" d="M219.304 87.0528C202.173 87.0527 193.608 81.4284 193.608 68.8649C193.608 56.3016 202.173 50.7291 219.304 50.729C236.435 50.7291 245 56.3016 245 68.8649C245 81.4284 236.435 87.0527 219.304 87.0528ZM204.433 68.8649C204.433 61.2956 208.374 59.8757 219.304 59.8757C230.234 59.8757 234.175 61.2956 234.175 68.8649C234.175 76.4345 230.234 77.9061 219.304 77.9061C208.374 77.9061 204.433 76.4345 204.433 68.8649Z" fill={ink} />
      <path fillRule="evenodd" clipRule="evenodd" d="M48.7224 77.8447L65.1481 54.6723C66.589 52.6647 68.6812 50.7314 71.9792 50.7314C75.2771 50.7314 77.3693 52.6647 78.8102 54.6723L95.2359 77.8447C97.8025 81.4653 95.2145 86.4748 90.7775 86.4748H53.1809C48.7438 86.4748 46.1558 81.4653 48.7224 77.8447ZM61.8707 77.4336L71.9792 63.1355L82.0876 77.4336H61.8707Z" fill={ink} />
      <path d="M135.577 60.7236H119.286C113.401 60.7238 108.987 64.245 108.987 69.291C108.987 74.2847 113.348 77.702 119.286 77.7021H142.565L135.577 86.7432H119.286C107.094 86.743 98.1079 79.0163 98.1079 68.8184C98.1079 58.5153 107.094 51.5773 119.286 51.5771H142.565L135.577 60.7236ZM157.272 64.0342H178.187V51.5771H189.012V52.1758C188.329 53.6892 187.369 55.1307 186.115 56.4365L170.03 73.1807H157.272V86.4609L157.001 86.7432H146.341V51.5771H157.272V64.0342ZM71.6118 51C74.9095 51.0001 77.002 52.9329 78.4429 54.9404L94.8687 78.1133C97.435 81.7339 94.8466 86.7432 90.4097 86.7432H65.3188L56.3374 66.8506L64.7808 54.9404C66.2216 52.933 68.3141 51 71.6118 51ZM61.5034 77.7021H81.7202L71.6118 63.4043L61.5034 77.7021Z" fill={notch} />
    </svg>
  );
}
