import { createServerFn } from "@tanstack/react-start";

/** Public: the bot's username, used to send browser visitors to Telegram. */
export const botLink = createServerFn({ method: "GET" }).handler(async () => {
  const bot = await import("./telegram-bot.server");
  const name = await bot.botUsername().catch(() => null);
  return { url: name ? `https://t.me/${name}` : null };
});
