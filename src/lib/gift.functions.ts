import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const input = z.object({
  initData: z.string().min(1).max(12000),
  occasion: z.string().trim().min(1).max(120),
  budget: z.number().int().min(1).max(100000),
  currency: z.enum(["stars", "coins"]),
  interests: z.string().trim().min(1).max(400),
  lang: z.enum(["ar", "en"]),
});

export type GiftIdea = { itemId: string; reason: string; message: string };

/** Suggests one Store item as a partner gift. Only Telegram-verified users may call it. */
export const suggestGift = createServerFn({ method: "POST" })
  .inputValidator((d: z.input<typeof input>) => input.parse(d))
  .handler(async ({ data }): Promise<{ idea: GiftIdea | null; error: string | null }> => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("ربط تيليجرام غير جاهز بعد");
    const { verifyTelegram } = await import("./telegram-verification");
    verifyTelegram(data.initData, token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { activePacks } = await import("./lailatna");
    const { AVATARS } = await import("./avatars");
    const packs = activePacks((await db.from("app_settings").select("value").eq("key", "stars_packs").maybeSingle()).data?.value);
    const prices = (await db.from("avatar_catalog").select("id,stars,coin_cost")).data ?? [];
    const catalog = [
      ...packs.map((p, i) => ({ id: `pack-${i}`, kind: "pack", name: p.name, keys: p.keys, coins: p.coins, price: p.stars, currency: "stars" })),
      ...AVATARS.filter((a) => a.tier !== "free").map((a) => {
        const row = prices.find((r) => r.id === a.id);
        return a.tier === "stars"
          ? { id: a.id, kind: "avatar", name: `${a.name} / ${a.nameEn}`, price: row?.stars ?? 0, currency: "stars" }
          : { id: a.id, kind: "avatar", name: `${a.name} / ${a.nameEn}`, price: row?.coin_cost ?? 0, currency: "coins" };
      }),
    ].filter((x) => x.currency === data.currency && x.price > 0);
    const affordable = catalog.filter((x) => x.price <= data.budget);
    const pool = affordable.length ? affordable : catalog;
    if (!pool.length) return { idea: null, error: "لا توجد عناصر متاحة في المتجر الآن" };

    const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions:
          "You are a warm gift advisor inside a private couples app. Pick exactly ONE item id from the catalog that best fits the occasion, budget and partner interests. Prefer items within budget. Write the reason (1-2 sentences) and a short sweet gift note to the partner, both in " +
          (data.lang === "ar" ? "Arabic (Egyptian-friendly, warm)" : "English") +
          ". Never invent items.",
        input: [
          {
            role: "user",
            content: JSON.stringify({ occasion: data.occasion, budget: `${data.budget} ${data.currency}`, interests: data.interests, catalog: pool }),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "gift_idea",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["itemId", "reason", "message"],
              properties: { itemId: { type: "string", enum: pool.map((p) => p.id) }, reason: { type: "string" }, message: { type: "string" } },
            },
          },
        },
      });
      let text = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") text += ev.delta;
      }
      const idea = JSON.parse(text) as GiftIdea;
      if (!pool.some((p) => p.id === idea.itemId)) return { idea: null, error: "تعذّر اقتراح هدية، حاول مجددًا" };
      return { idea, error: null };
    } catch (e) {
      if (e instanceof GatewayError) {
        console.error("Gift advisor gateway error", e.code, e.httpStatus, e.ids);
        if (e.httpStatus === 402) return { idea: null, error: "خدمة الاقتراحات متوقفة مؤقتًا" };
        if (e.httpStatus === 429) return { idea: null, error: "ضغط كبير الآن، جرّب بعد قليل" };
        return { idea: null, error: "تعذّر اقتراح هدية، حاول مجددًا" };
      }
      throw e;
    }
  });
