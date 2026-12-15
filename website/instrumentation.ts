// Next.js server startup hook. Starts the Telegram notary bot's long-polling
// loop once, in the Node.js runtime only, when the notary is configured. Runs in
// `next dev` and `next start` alike (one persistent process), so the bot and the
// /api/telegram routes share the same in-process challenge Flow.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { notaryConfigured } = await import("./lib/notary/service");
  if (!notaryConfigured()) {
    console.log(
      "[notary] telegram notary disabled — set NOTARY_SECRET_KEY, TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME to enable it",
    );
    return;
  }
  const { startBotOnce } = await import("./lib/notary/bot");
  startBotOnce();
}
