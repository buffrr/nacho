// Android App Links — the Android counterpart of the iOS AASA. Lets
// nacho.io/<handle> (paths containing "@") open the nacho Android app when
// installed, and fall back to this website otherwise. Served at
// /.well-known/assetlinks.json with `application/json`.
//
// The SHA-256 fingerprint MUST be the certificate that SIGNS the installed app.
// With Play App Signing that is the "app signing key certificate" (Play Console
// → Test and release → App integrity). Include the upload key's SHA-256 too so
// builds installed outside Play (internal-app-sharing, direct APK) also verify.
// These fingerprints are public, not secrets. Set them via env in prod, or
// paste them into the fallback list below.
export const dynamic = "force-static";

const SHA256_FINGERPRINTS = (
  process.env.ANDROID_CERT_SHA256 ??
  // Play App Signing key SHA-256 (Play Console → App integrity) for production,
  // PLUS the project debug keystore (android/app/debug.keystore) so local
  // `expo run:android` dev builds can use passkeys too. Both are public, not
  // secrets; override the whole list via ANDROID_CERT_SHA256 (comma-separated).
  "E5:04:30:17:F4:44:02:8E:E4:D6:39:07:CA:4F:C0:97:D2:A9:7F:1E:4F:1E:D8:DD:84:74:AB:71:20:FD:B4:14," +
    "FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const ASSETLINKS = [
  {
    // App Links (nacho.io/<handle> opens the app) AND passkeys. Android's
    // Credential Manager requires `get_login_creds` for a passkey scoped to
    // this domain (RP id = nacho.io; see src/passkey.ts).
    relation: [
      "delegate_permission/common.handle_all_urls",
      "delegate_permission/common.get_login_creds",
    ],
    target: {
      namespace: "android_app",
      package_name: "com.impervious.nacho",
      sha256_cert_fingerprints: SHA256_FINGERPRINTS,
    },
  },
];

export function GET() {
  return new Response(JSON.stringify(ASSETLINKS), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=3600",
    },
  });
}
