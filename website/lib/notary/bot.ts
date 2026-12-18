// The Telegram bot side of the notary. The same update-handling logic
// (processUpdate) runs two ways:
//   • local dev — a long-polling getUpdates loop (startBotOnce), because a webhook
//     can't reach localhost;
//   • production — the webhook route (app/api/telegram/webhook) calls
//     processUpdate() per update, since Amplify's serverless compute can't hold a
//     long-poll loop. The shared challenge state lives in DynamoDB (see store.ts).

import { botConfig, store, sign } from "./service";
import { normalizeTelegramUsername } from "./proof";
import type { TgUser } from "./flow";

const CONFIRM = "y:";
const CANCEL = "n:";

type TgResponse<T> = { ok: boolean; result?: T; description?: string };
type TgChat = { id: number; type: string };
type TgFrom = { id: number; is_bot?: boolean; username?: string };
type TgMessage = { message_id: number; from?: TgFrom; chat: TgChat; text?: string };
type TgCallback = { id: string; from: TgFrom; message?: TgMessage; data?: string };
export type TgUpdate = { update_id: number; message?: TgMessage; callback_query?: TgCallback };

// Minimal Telegram Bot API client, built from botConfig().
class TgApi {
  private readonly base: string;
  constructor() {
    const { token, apiBase } = botConfig();
    this.base = `${apiBase}/bot${token}`;
  }
  async call<T>(method: string, body: unknown): Promise<T | null> {
    try {
      const res = await fetch(`${this.base}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as TgResponse<T>;
      if (data.ok && data.result !== undefined) return data.result;
      console.warn(`[notary] telegram ${method}: ${data.description ?? "request failed"}`);
      return null;
    } catch (e) {
      console.warn(`[notary] telegram ${method}: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }
  async send(chatId: number, text: string, buttons?: unknown) {
    const body: Record<string, unknown> = { chat_id: chatId, text };
    if (buttons) body.reply_markup = { inline_keyboard: buttons };
    await this.call("sendMessage", body);
  }
  async edit(chatId: number, messageId: number, text: string) {
    await this.call("editMessageText", { chat_id: chatId, message_id: messageId, text });
  }
  async answer(callbackId: string) {
    await this.call("answerCallbackQuery", { callback_query_id: callbackId });
  }
}

// --- update handling (shared by the poll loop and the webhook) ---------------

async function onMessage(api: TgApi, m: TgMessage) {
  const from = m.from;
  const text = m.text;
  if (!from || text === undefined) return;
  if (m.chat.type !== "private" || from.is_bot) return;

  const token = text.startsWith("/start") ? text.slice("/start".length).trim() : "";
  if (!token) {
    await api.send(
      m.chat.id,
      "This bot links Telegram accounts to nacho keynames. Start from the app's " +
        '"Verify with the Nacho bot" button; it opens this chat with a one-time link.',
    );
    return;
  }

  // The claim record names the account by username, so one is required.
  const username = from.username ? normalizeTelegramUsername(from.username) : null;
  if (!username) {
    await api.send(
      m.chat.id,
      "Your Telegram account needs a username to be linked. Set one in " +
        "Settings → Username, then open the link from nacho again.",
    );
    return;
  }
  const shown = `@${username}`;
  const user: TgUser = { id: BigInt(from.id), username };

  const r = await store().open(token, user);
  switch (r.tag) {
    case "prompt": {
      const body =
        `Link your Telegram account ${shown} to the keyname ${r.handle}?\n\n` +
        `Only confirm if you started this from your own nacho app. ` +
        `Anyone who sees ${r.handle} will see this Telegram account linked to it.`;
      const buttons = [[
        { text: "Confirm", callback_data: `${CONFIRM}${token}` },
        { text: "Cancel", callback_data: `${CANCEL}${token}` },
      ]];
      await api.send(m.chat.id, body, buttons);
      break;
    }
    case "notFound":
      await api.send(m.chat.id, "This link has expired. Start again from the app.");
      break;
    case "claimedByOther":
      await api.send(m.chat.id, "This link was already opened by another Telegram account.");
      break;
    case "finished":
      await api.send(m.chat.id, "This link has already been used.");
      break;
  }
}

async function onCallback(api: TgApi, q: TgCallback) {
  const data = q.data ?? "";
  let confirm: boolean;
  let token: string;
  if (data.startsWith(CONFIRM)) {
    confirm = true;
    token = data.slice(CONFIRM.length);
  } else if (data.startsWith(CANCEL)) {
    confirm = false;
    token = data.slice(CANCEL.length);
  } else {
    return;
  }

  const r = await store().decide(token, BigInt(q.from.id), confirm, sign);
  let reply: string;
  switch (r.tag) {
    case "linked":
      reply = `Linked to ${r.handle}. You can go back to the app.`;
      break;
    case "declined":
      reply = `Cancelled. Nothing was linked to ${r.handle}.`;
      break;
    case "notFound":
      reply = "This link has expired. Start again from the app.";
      break;
    case "notYours":
      reply = "Only the account that opened this link can confirm it.";
      break;
    case "finished":
      reply = "This link has already been used.";
      break;
    case "error":
      reply = "Something went wrong. Please try again.";
      break;
  }
  await api.answer(q.id);
  if (q.message) await api.edit(q.message.chat.id, q.message.message_id, reply);
}

// Process one Telegram update. Called per webhook POST in production, and per
// polled update in dev.
export async function processUpdate(update: TgUpdate): Promise<void> {
  const api = new TgApi();
  if (update.message) await onMessage(api, update.message);
  else if (update.callback_query) await onCallback(api, update.callback_query);
}

// --- long-poll loop (local dev only) -----------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function runLoop(signal: { stopped: boolean }): Promise<void> {
  const api = new TgApi();
  // getUpdates can't run while a webhook is set.
  await api.call("deleteWebhook", { drop_pending_updates: false });
  if (process.env.NODE_ENV !== "production") console.log("[notary] telegram bot polling");
  let offset = 0;
  for (;;) {
    if (signal.stopped) return;
    const updates = await api.call<TgUpdate[]>("getUpdates", {
      offset,
      timeout: 30,
      allowed_updates: ["message", "callback_query"],
    });
    if (updates) {
      for (const u of updates) {
        offset = Math.max(offset, u.update_id + 1);
        await processUpdate(u);
      }
    } else {
      await sleep(5000);
    }
  }
}

// Start the dev poll loop once for this process. Guards against double-start
// across dev HMR via a global flag. Not used in production (webhook instead).
export function startBotOnce() {
  const g = globalThis as unknown as { __nachoNotaryBot?: boolean };
  if (g.__nachoNotaryBot) return;
  g.__nachoNotaryBot = true;
  void runLoop({ stopped: false }).catch((e) => {
    g.__nachoNotaryBot = false;
    console.error(`[notary] telegram bot crashed: ${e instanceof Error ? e.message : e}`);
  });
}
