import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

type Update = {
  pre_checkout_query?: { id: string; invoice_payload: string; total_amount: number; currency: string };
  message?: {
    from?: { id: number };
    successful_payment?: { invoice_payload: string; total_amount: number; currency: string; telegram_payment_charge_id: string };
  };
};

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const bot = await import("@/lib/telegram-bot.server");
        if (!same(request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "", bot.webhookSecret()))
          return new Response("Unauthorized", { status: 401 });
        const update = (await request.json()) as Update;
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const packs = bot.parsePacks(
          (await db.from("app_settings").select("value").eq("key", "stars_packs").maybeSingle()).data?.value,
        );
        const avatars = (await db.from("avatar_catalog").select("id,stars")).data ?? [];
        const checkAvatar = (payload: string, amount: number, currency: string) => {
          const match = /^avatar:(stars-[1-5]):([0-9a-f-]{36})$/.exec(payload);
          const userId = match?.[2];
          const avatar = avatars.find((row) => row.id === match?.[1] && row.stars === amount);
          return userId && avatar && currency === "XTR" ? { userId, avatarId: avatar.id } : null;
        };
        const check = (payload: string, amount: number, currency: string) => {
          const m = /^pack:(\d+):([0-9a-f-]{36})$/.exec(payload);
          const pack = m ? packs[Number(m[1])] : undefined;
          const userId = m?.[2];
          return userId && pack && currency === "XTR" && pack.stars === amount ? { userId, keys: pack.keys, coins: pack.coins } : null;
        };
        const q = update.pre_checkout_query;
        if (q) {
          const ok = Boolean(check(q.invoice_payload, q.total_amount, q.currency) || checkAvatar(q.invoice_payload, q.total_amount, q.currency));
          await bot.botCall("answerPreCheckoutQuery", {
            pre_checkout_query_id: q.id,
            ok,
            ...(ok ? {} : { error_message: "الباقة لم تعد متاحة" }),
          });
          return Response.json({ ok: true });
        }
        const paid = update.message?.successful_payment;
        if (paid) {
          // Tell both sides when one partner paid for the other (never blocks crediting).
          const announce = async (recipientId: string, label: string) => {
            const r = (await db.from("users").select("tg_id,nickname").eq("id", recipientId).maybeSingle()).data;
            const payerTg = update.message?.from?.id;
            if (!r || !payerTg || payerTg === r.tg_id) return;
            const payer = (await db.from("users").select("nickname").eq("tg_id", payerTg).maybeSingle()).data;
            const url = new URL(request.url).origin;
            await bot.notifyTelegram(r.tg_id, `🎁 ${payer?.nickname ?? "شريكك"} اشترى لك ${label}! وصلت إلى حسابك ✨`, url);
            await bot.notifyTelegram(payerTg, `✅ تم شراء ${label} لـ ${r.nickname} بنجاح 💝`, url);
          };
          const avatar = checkAvatar(paid.invoice_payload, paid.total_amount, paid.currency);
          if (avatar) {
            const result = await db.rpc("lailatna_credit_avatar", { p_user: avatar.userId, p_avatar: avatar.avatarId, p_charge: paid.telegram_payment_charge_id });
            if (result.error) return new Response("Retry payment", { status: 500 });
            if (result.data) await announce(avatar.userId, "أفاتار حصري");
            return Response.json({ ok: true });
          }
          const v = check(paid.invoice_payload, paid.total_amount, paid.currency);
          if (v) {
            const result = await db.rpc("lailatna_credit_pack", {
              p_user: v.userId,
              p_keys: v.keys,
              p_coins: v.coins,
              p_charge: paid.telegram_payment_charge_id,
            });
            if (result.data) await announce(v.userId, [v.keys ? `${v.keys} 🔑` : "", v.coins ? `${v.coins} 🌙` : ""].filter(Boolean).join(" + "));
          }
        }
        return Response.json({ ok: true });
      },
    },
  },
});
