import { NextResponse, type NextRequest } from "next/server";
import { notaryConfigured, webhookMode, webhookSecret } from "@/lib/notary/service";
import { processUpdate, type TgUpdate } from "@/lib/notary/bot";

// Telegram webhook (production). Telegram POSTs each bot update here instead of
// us long-polling — the serverless equivalent of bot.ts's poll loop. The shared
// challenge state is in DynamoDB (store.ts), so this handler and the
// /api/telegram/challenges routes don't need to be the same instance.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<NextResponse> {
  // Active only in production webhook mode; local dev uses long-polling.
  if (!notaryConfigured() || !webhookMode()) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  // Authenticate the call: Telegram echoes the secret we gave setWebhook in the
  // X-Telegram-Bot-Api-Secret-Token header. No secret match ⇒ not from Telegram.
  const secret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (secret !== webhookSecret()) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let update: TgUpdate | null = null;
  try {
    update = (await req.json()) as TgUpdate;
  } catch {
    return NextResponse.json({ ok: true }); // malformed — ack so Telegram won't retry
  }
  try {
    await processUpdate(update);
  } catch (e) {
    // Ack anyway: a 5xx makes Telegram retry the same update indefinitely.
    console.error(`[notary] webhook processing failed: ${e instanceof Error ? e.message : e}`);
  }
  return NextResponse.json({ ok: true });
}
