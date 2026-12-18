import { NextResponse, type NextRequest } from "next/server";
import { canonicalHandle } from "@/lib/notary/proof";
import { notaryConfigured, store, botLink } from "@/lib/notary/service";

// Start a Telegram bot-confirmation challenge for a keyname. Returns a one-time
// deep link the owner opens in Telegram; they confirm in the bot, then the
// client polls GET /api/telegram/challenges/[token] for the signed proof.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!notaryConfigured()) {
    return NextResponse.json(
      { error: "platform_disabled", message: "Telegram verification isn't configured." },
      { status: 503 },
    );
  }
  let body: { handle?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const handle = canonicalHandle(String(body.handle ?? ""));
  if (!handle) {
    return NextResponse.json(
      { error: "invalid_handle", message: "That isn't a valid keyname." },
      { status: 400 },
    );
  }
  const created = await store().create(handle);
  if (!created) {
    return NextResponse.json(
      { error: "busy", message: "Too many pending verifications; try again shortly." },
      { status: 503 },
    );
  }
  return NextResponse.json({
    token: created.token,
    link: botLink(created.token),
    expires_at: created.expiresAt,
  });
}
