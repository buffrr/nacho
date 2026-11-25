import { NextResponse, type NextRequest } from "next/server";
import { ATBITCOIN_BASE, isAllowed, timeoutFor, rewriteSetCookie } from "@/lib/atbitcoin";

// Pass-through proxy to atbitcoin's purchase API. Browser → nacho.io/api/
// atbitcoin/<path> → atbitcoin.com/api/<path>. Keeps the buy flow same-origin
// (session cookie, no CORS). Guarded by an allowlist; relays the session cookie
// both ways (binding it to nacho.io) and forwards the real client IP for the
// upstream WAF. See lib/atbitcoin.ts + the integration guide.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function proxy(req: NextRequest, parts: string[]): Promise<Response> {
  const path = parts.join("/");
  if (!isAllowed(req.method, path)) {
    return NextResponse.json({ error: "not proxied" }, { status: 404 });
  }

  const url = `${ATBITCOIN_BASE}/api/${path}${req.nextUrl.search}`;

  // Forward headers the upstream needs; let fetch set its own host/length.
  const headers = new Headers();
  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const ct = req.headers.get("content-type");
  if (ct) headers.set("content-type", ct);
  headers.set("accept", req.headers.get("accept") ?? "*/*");
  // Real client IP for the atbitcoin WAF (rate limits / bot detection).
  const fwd =
    req.headers.get("x-forwarded-for") ??
    req.headers.get("x-real-ip") ??
    "";
  if (fwd) headers.set("x-forwarded-for", fwd);
  headers.set("x-via-nacho", "1"); // lets atbitcoin log-tag our traffic

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutFor(path));
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      signal: ctrl.signal,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "upstream unreachable" }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }

  // Self-heal a stale cart session. atbitcoin's backend returns 500 (rather than
  // 401) when a cart request carries an expired session cookie, which dead-ends
  // the cart. Retry once WITHOUT the cookie so they mint a fresh session — its
  // Set-Cookie is relayed below, replacing the stale one — turning the error
  // into a working (empty) cart. Scoped to cart paths, only when we sent a cookie.
  if (upstream.status >= 500 && cookie && /^cart\//.test(path)) {
    const retryHeaders = new Headers(headers);
    retryHeaders.delete("cookie");
    const ctrl2 = new AbortController();
    const timer2 = setTimeout(() => ctrl2.abort(), timeoutFor(path));
    try {
      const retry = await fetch(url, {
        method: req.method,
        headers: retryHeaders,
        body,
        redirect: "manual",
        signal: ctrl2.signal,
        cache: "no-store",
      });
      if (retry.status < 500) upstream = retry;
    } catch {
      /* keep the original 5xx */
    } finally {
      clearTimeout(timer2);
    }
  }

  // Relay the body verbatim (QR is image/png — must NOT be JSON-wrapped).
  const out = new NextResponse(upstream.body, { status: upstream.status });
  const upType = upstream.headers.get("content-type");
  if (upType) out.headers.set("content-type", upType);
  // Cart/checkout must never be cached — a stale cart is user-visible-wrong.
  out.headers.set("cache-control", "no-store");

  // Relay session cookies, rewritten to bind to nacho.io. Keep them even on
  // errors — atbitcoin sometimes issues a session during a 400.
  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : upstream.headers.get("set-cookie")
        ? [upstream.headers.get("set-cookie") as string]
        : [];
  for (const c of setCookies) out.headers.append("set-cookie", rewriteSetCookie(c));

  return out;
}

export function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return ctx.params.then((p) => proxy(req, p.path));
}
export function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return ctx.params.then((p) => proxy(req, p.path));
}
export function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return ctx.params.then((p) => proxy(req, p.path));
}
