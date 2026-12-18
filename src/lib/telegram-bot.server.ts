import { createHash } from "node:crypto";
// Bot API calls stay server-side; the bot token never reaches the browser.
export async function botCall<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("ربط تيليجرام غير جاهز بعد");
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!res.ok || !json.ok) {
    console.error(`Telegram ${method} failed [${res.status}]: ${json.description ?? ""}`);
    throw new Error(`تعذّر الاتصال بتيليجرام: ${json.description ?? res.status}`);
  }
  return json.result as T;
}
export function webhookSecret() {
  return createHash("sha256")
    .update(`lailatna-webhook:${process.env["TELEGRAM_BOT_TOKEN"] ?? ""}`)
    .digest("base64url");
}
let username: string | null = null;
export async function botUsername() {
  if (!username) username = (await botCall<{ username: string }>("getMe", {})).username;
  return username;
}
/** Discreet partner ping; never throws so the app keeps working if Telegram is unreachable. */
export async function notifyTelegram(chatId: number, text: string, appUrl: string) {
  try {
    await botCall("sendMessage", {
      chat_id: chatId,
      text,
      reply_markup: { inline_keyboard: [[{ text: "افتح ليلتنا 🌙", web_app: { url: appUrl } }]] },
    });
    return true;
  } catch {
    return false;
  }
}
export { activePacks as parsePacks } from "./lailatna";
