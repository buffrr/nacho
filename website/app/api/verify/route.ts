import { NextResponse, type NextRequest } from "next/server";
import { normalizeHandle } from "@/lib/peek";
import { verifyHandle } from "@/lib/crossVerify";

// Server-side cross-verification endpoint for the profile page. The libveritas
// WASM Node build needs the Node.js runtime (it reads its .wasm from disk).
export const runtime = "nodejs";
// Verification is cached in-process (see crossVerify.ts); let the CDN cache the
// response briefly too so bursts of views collapse to one function invocation.
export const revalidate = 300;

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("handle") ?? "";
  const handle = normalizeHandle(raw);
  if (!handle) return NextResponse.json({ outcomes: {} });
  try {
    const outcomes = await verifyHandle(handle);
    return NextResponse.json(
      { outcomes },
      { headers: { "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600" } },
    );
  } catch (e) {
    // Never fail the page over verification — report nothing verified.
    return NextResponse.json({ outcomes: {}, error: e instanceof Error ? e.message : String(e) });
  }
}
