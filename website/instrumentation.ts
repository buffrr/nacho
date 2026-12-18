// Next.js server startup hook. In LOCAL DEV it starts the Telegram notary bot's
// long-polling loop once (one persistent process, in-memory challenge store). In
// PRODUCTION the notary runs webhook-mode (serverless) instead — Telegram POSTs
// updates to /api/telegram/webhook and state lives in DynamoDB — so there's no
// loop to start here.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { notaryConfigured, webhookMode } = await import("./lib/notary/service");
  if (!notaryConfigured()) {
    console.log(
      "[notary] telegram notary disabled — set NOTARY_SECRET_KEY, TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME to enable it",
    );
    return;
  }
  if (webhookMode()) {
    // Production: the Telegram webhook drives the bot, not a poll loop.
    return;
  }
  const { startBotOnce } = await import("./lib/notary/bot");
  startBotOnce();
}
