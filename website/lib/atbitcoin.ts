// Config + allowlist for the atbitcoin purchase proxy. The browser calls
// nacho.io/api/atbitcoin/<path>; the proxy forwards to atbitcoin.com/api/<path>
// (same-origin from the browser → no CORS, the session cookie just works).
// See "atbitcoin API — integration guide for Nacho web.md". No business logic
// lives in the proxy; it's a guarded pass-through.

export const ATBITCOIN_BASE = (
  process.env.ATBITCOIN_API_BASE ?? "https://atbitcoin.com"
).replace(/\/$/, "");

// The exact subset of atbitcoin /api endpoints we forward. Anything not matched
// is refused — IAP endpoints, webhooks, the subs daemon and HTML pages must NOT
// be proxied (they break signatures / misroute callbacks).
const ALLOW: { method: string; re: RegExp }[] = [
  { method: "GET", re: /^namespaces$/ },
  { method: "GET", re: /^search$/ },
  { method: "POST", re: /^spaces\/status$/ },
  { method: "GET", re: /^space\/[^/]+$/ },
  { method: "GET", re: /^qr$/ },
  { method: "GET", re: /^cart\/count$/ },
  { method: "POST", re: /^cart\/add$/ },
  { method: "DELETE", re: /^cart\/remove$/ },
  { method: "POST", re: /^cart\/checkout-stripe$/ },
  { method: "POST", re: /^cart\/checkout-lightning$/ },
  { method: "POST", re: /^cart\/checkout-bitcoin$/ },
  { method: "POST", re: /^claim-code$/ },
];

export function isAllowed(method: string, path: string): boolean {
  return ALLOW.some((a) => a.method === method && a.re.test(path));
}

// Checkout endpoints create BTCPay/Stripe invoices and can take several seconds.
export function timeoutFor(path: string): number {
  return /^cart\/checkout-/.test(path) ? 30_000 : 10_000;
}

// Rewrite an upstream Set-Cookie so it binds to THIS origin (nacho.io): drop the
// Domain attribute, and force the hardened attributes the guide requires. The
// session value stays isolated to nacho.io.
export function rewriteSetCookie(raw: string): string {
  // Keep "name=value" (first part); drop every attribute we will re-impose.
  const [pair] = raw.split(";");
  return `${pair.trim()}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}
