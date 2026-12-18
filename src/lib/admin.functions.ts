import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const room = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300),
  title_en: z.string().trim().max(60).nullable(),
  description_en: z.string().trim().max(300).nullable(),
  category: z.enum(["truth_dare", "roleplay", "dominance"]),
  level: z.number().int().min(1).max(3),
  icon: z.string().trim().min(1).max(8),
  engine_type: z.enum(["truth_or_dare", "roleplay", "questions"]),
  key_cost: z.number().int().min(0).max(5),
  heat_level: z.number().int().min(1).max(3),
  has_secret_hints: z.boolean(),
  published: z.boolean(),
});
const card = z.object({
  id: z.string().uuid().optional(),
  room_id: z.string().uuid(),
  prompt: z.string().trim().min(1).max(300),
  partner_secret_hint: z.string().trim().max(300).nullable(),
  card_text_en: z.string().trim().max(300).nullable(),
  partner_secret_hint_en: z.string().trim().max(300).nullable(),
  tier: z.enum(["normal", "spicy", "black"]),
  target_role: z.enum(["any", "husband", "wife"]),
  timer_seconds: z.number().int().min(10).max(600),
});
const economy = z.object({
  daily_coins: z.number().int().min(0).max(100),
  free_key_per_day: z.number().int().min(0).max(10),
  coins_per_key: z.number().int().min(1).max(1000),
  referral_keys: z.number().int().min(0).max(20),
  welcome_keys: z.number().int().min(0).max(20),
  welcome_coins: z.number().int().min(0).max(100),
});
const pack = z.object({
  name: z.string().trim().min(1).max(40),
  stars: z.number().int().min(1).max(10000),
  keys: z.number().int().min(0).max(500),
  coins: z.number().int().min(0).max(5000).default(0),
  popular: z.boolean(),
  active: z.boolean(),
});
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("overview") }),
  z.object({ action: z.literal("grant-keys"), target: z.string().trim().min(1).max(64), keys: z.number().int().min(1).max(100) }),
  z.object({ action: z.literal("users"), q: z.string().trim().max(60).default("") }),
  z.object({
    action: z.literal("user-gift"),
    userId: z.string().uuid(),
    keys: z.number().int().min(0).max(500).default(0),
    coins: z.number().int().min(0).max(5000).default(0),
    avatarId: z.string().regex(/^(free|premium|stars)-[1-5]$/).nullable().default(null),
    message: z.string().trim().max(500).default(""),
  }),
  z.object({ action: z.literal("rooms") }),
  z.object({ action: z.literal("room-save"), room }),
  z.object({ action: z.literal("room-delete"), id: z.string().uuid() }),
  z.object({ action: z.literal("cards"), roomId: z.string().uuid(), tier: z.enum(["normal", "spicy", "black"]).optional() }),
  z.object({ action: z.literal("card-save"), card }),
  z.object({ action: z.literal("card-delete"), id: z.string().uuid() }),
  z.object({
    action: z.literal("cards-bulk"),
    roomId: z.string().uuid(),
    tier: z.enum(["normal", "spicy", "black"]),
    text: z.string().max(60000),
  }),
  z.object({ action: z.literal("settings") }),
  z.object({ action: z.literal("economy-save"), economy }),
  z.object({ action: z.literal("packs-save"), packs: z.array(pack).max(12) }),
]);
const envelope = z.object({
  initData: z.string().min(1).max(12000),
  currentPin: z.string().regex(/^\d{4}$/).optional(),
  op: input,
});

/** Every admin call re-verifies Telegram identity, PIN and the protected admin role server-side. */
export const adminAction = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof envelope>) => envelope.parse(data))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("ربط تيليجرام غير جاهز بعد");
    const { verifyTelegram } = await import("./telegram-verification");
    const identity = verifyTelegram(data.initData, token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const me = (await db.from("users").select("id,pin_hash,pin_blocked_until").eq("tg_id", identity.id).maybeSingle()).data;
    if (!me) throw new Error("غير مصرّح");
    const role = (await db.from("user_roles").select("id").eq("user_id", me.id).eq("role", "admin").maybeSingle()).data;
    if (!role) throw new Error("هذه الصفحة للأدمن فقط");
    if (me.pin_hash) {
      if (me.pin_blocked_until && new Date(me.pin_blocked_until).getTime() > Date.now()) throw new Error("الحساب مقفل مؤقتًا");
      const { scryptSync, timingSafeEqual } = await import("node:crypto");
      const [salt, hash] = me.pin_hash.split(":");
      const v = scryptSync(data.currentPin ?? "", salt ?? "", 32);
      const saved = Buffer.from(hash ?? "", "hex");
      if (v.length !== saved.length || !timingSafeEqual(v, saved)) throw new Error("افتح التطبيق برمزك أولًا");
    }
    const op = data.op;
    const log = async (action: string, details: Record<string, unknown>) => {
      await db.from("admin_logs").insert({ admin_id: me.id, action, details: details as never });
    };
    const must = <T,>(r: { data: T; error: { message: string } | null }) => {
      if (r.error) throw new Error(r.error.message);
      return r.data;
    };
    switch (op.action) {
      case "overview": {
        const count = async (t: "users" | "active_rooms") =>
          t === "users"
            ? (await db.from("users").select("id", { count: "exact", head: true }).eq("tg_verified", true)).count ?? 0
            : (await db.from(t).select("id", { count: "exact", head: true })).count ?? 0;
        const linked =
          (await db.from("couples").select("id", { count: "exact", head: true }).not("husband_id", "is", null).not("wife_id", "is", null)).count ?? 0;
        const stars = must(await db.from("transactions").select("amount,kind").eq("kind", "stars_purchase")) ?? [];
        const logs = must(await db.from("admin_logs").select("id,action,details,created_at").order("created_at", { ascending: false }).limit(20));
        return {
          kind: "overview" as const,
          users: await count("users"),
          couples: linked,
          activeRooms: await count("active_rooms"),
          purchases: stars.length,
          logs: logs ?? [],
        };
      }
      case "grant-keys": {
        const t = op.target;
        const isUuid = /^[0-9a-f-]{36}$/i.test(t);
        const c = must(
          await db.from("couples").select("id,husband_id,wife_id,invite_code").eq(isUuid ? "id" : "invite_code", isUuid ? t : t.toUpperCase()).maybeSingle(),
        );
        if (!c) throw new Error("لم نجد هذا الثنائي");
        const members = [c.husband_id, c.wife_id].filter((x): x is string => Boolean(x));
        for (const id of members) {
          const u = must(await db.from("users").select("permanent_keys").eq("id", id).single());
          must(await db.from("users").update({ permanent_keys: (u?.permanent_keys ?? 0) + op.keys }).eq("id", id));
          must(await db.from("transactions").insert({ user_id: id, couple_id: c.id, kind: "admin_gift", currency: "key", amount: op.keys }));
        }
        await log("grant_keys", { couple: c.invite_code, keys: op.keys, members: members.length });
        return { kind: "ok" as const, message: `تم إهداء ${op.keys} مفاتيح لكل شريك (${members.length}) 🎁` };
      }
      case "users": {
        const q = op.q.replace(/[%,()]/g, "");
        let query = db
          .from("users")
          .select("id,tg_id,nickname,role,couple_id,permanent_keys,free_key,daily_coins,vault_coins,avatar_id")
          .eq("tg_verified", true)
          .order("nickname")
          .limit(50);
        if (q) query = /^\d+$/.test(q) ? query.eq("tg_id", Number(q)) : query.ilike("nickname", `%${q}%`);
        const list = must(await query) ?? [];
        const ids = [...new Set(list.map((u) => u.couple_id).filter((x): x is string => Boolean(x)))];
        const couples = ids.length ? must(await db.from("couples").select("id,invite_code,husband_id,wife_id,streak").in("id", ids)) ?? [] : [];
        const mateIds = couples.flatMap((c) => [c.husband_id, c.wife_id]).filter((x): x is string => Boolean(x));
        const mates = mateIds.length ? must(await db.from("users").select("id,nickname,avatar_id").in("id", mateIds)) ?? [] : [];
        const owned = list.length ? must(await db.from("avatar_ownership").select("user_id,avatar_id").in("user_id", list.map((u) => u.id))) ?? [] : [];
        return {
          kind: "users" as const,
          users: list.map((u) => {
            const c = couples.find((x) => x.id === u.couple_id);
            const mateId = c ? (u.role === "husband" ? c.wife_id : c.husband_id) : null;
            return { ...u, tg_id: Number(u.tg_id), invite: c?.invite_code ?? null, streak: c?.streak ?? 0, partner: mates.find((m) => m.id === mateId)?.nickname ?? null, partnerAvatar: mates.find((m) => m.id === mateId)?.avatar_id ?? null, owned: owned.filter((o) => o.user_id === u.id).map((o) => o.avatar_id) };
          }),
        };
      }
      case "user-gift": {
        if (!op.keys && !op.coins && !op.avatarId && !op.message) throw new Error("اختر هدية أو اكتب رسالة");
        const u = must(await db.from("users").select("id,tg_id,nickname").eq("id", op.userId).maybeSingle());
        if (!u) throw new Error("المستخدم غير موجود");
        if (op.keys || op.coins || op.avatarId)
          must(await db.rpc("lailatna_admin_gift", { p_user: u.id, p_keys: op.keys, p_coins: op.coins, p_avatar: op.avatarId as string }));
        const bot = await import("./telegram-bot.server");
        const { getRequest } = await import("@tanstack/react-start/server");
        const gifts = [op.keys ? `${op.keys} 🔑` : "", op.coins ? `${op.coins} 🌙` : "", op.avatarId ? "أفاتار جديد 🎭" : ""].filter(Boolean).join(" + ");
        const text = [gifts ? `🎁 وصلتك هدية من إدارة ليلتنا: ${gifts}` : "", op.message ? `💬 ${op.message}` : ""].filter(Boolean).join("\n\n");
        const sent = await bot.notifyTelegram(Number(u.tg_id), text, new URL(getRequest().url).origin);
        await log("user_gift", { user: u.nickname, keys: op.keys, coins: op.coins, avatar: op.avatarId, message: Boolean(op.message) });
        return { kind: "ok" as const, message: `تم الإرسال إلى ${u.nickname} ✅${sent ? "" : " (تعذّر إرسال إشعار تيليجرام)"}` };
      }
      case "rooms": {
        const rooms = must(await db.from("rooms_config").select("*").order("key_cost")) ?? [];
        const cards = must(await db.from("cards_library").select("room_id")) ?? [];
        return {
          kind: "rooms" as const,
          rooms: rooms.map((r) => ({ ...r, cards: cards.filter((c) => c.room_id === r.id).length })),
        };
      }
      case "room-save": {
        const { id, ...row } = op.room;
        if (id) must(await db.from("rooms_config").update(row).eq("id", id));
        else must(await db.from("rooms_config").insert(row));
        await log(id ? "room_edit" : "room_create", { title: row.title });
        return { kind: "ok" as const, message: id ? "تم تحديث الغرفة ✅" : "تمت إضافة الغرفة ✅" };
      }
      case "room-delete": {
        const busy = (await db.from("active_rooms").select("id", { count: "exact", head: true }).eq("room_id", op.id)).count ?? 0;
        if (busy) throw new Error("لا يمكن الحذف: هناك ثنائي يلعب في هذه الغرفة الآن");
        const r = must(await db.from("rooms_config").delete().eq("id", op.id).select("title").maybeSingle());
        await log("room_delete", { title: r?.title ?? op.id });
        return { kind: "ok" as const, message: "تم حذف الغرفة 🗑️" };
      }
      case "cards": {
        let q = db.from("cards_library").select("*").eq("room_id", op.roomId);
        if (op.tier) q = q.eq("tier", op.tier);
        return { kind: "cards" as const, cards: must(await q.order("tier")) ?? [] };
      }
      case "card-save": {
        const { id, ...row } = op.card;
        const clean = { ...row, partner_secret_hint: row.partner_secret_hint || null, card_text_en: row.card_text_en || null, partner_secret_hint_en: row.partner_secret_hint_en || null };
        if (id) must(await db.from("cards_library").update(clean).eq("id", id));
        else must(await db.from("cards_library").insert(clean));
        await log(id ? "card_edit" : "card_create", { prompt: row.prompt.slice(0, 60) });
        return { kind: "ok" as const, message: id ? "تم تحديث الكارت ✅" : "تمت إضافة الكارت ✅" };
      }
      case "card-delete": {
        must(await db.from("cards_library").delete().eq("id", op.id));
        await log("card_delete", { id: op.id });
        return { kind: "ok" as const, message: "تم حذف الكارت 🗑️" };
      }
      case "cards-bulk": {
        const { parseBulkCards } = await import("./lailatna");
        const lines = parseBulkCards(op.text);
        if (!lines.length) throw new Error("الصق كارتًا واحدًا على الأقل");
        must(await db.from("cards_library").insert(lines.map((prompt) => ({ room_id: op.roomId, tier: op.tier, prompt }))));
        await log("cards_bulk", { room: op.roomId, count: lines.length, tier: op.tier });
        return { kind: "ok" as const, message: `تمت إضافة ${lines.length} كارت ✅` };
      }
      case "settings": {
        const rows = must(await db.from("app_settings").select("key,value").in("key", ["economy", "stars_packs"])) ?? [];
        const e = (rows.find((r) => r.key === "economy")?.value ?? {}) as Record<string, unknown>;
        const n = (k: string, d: number) => (typeof e[k] === "number" ? (e[k] as number) : d);
        const raw = rows.find((r) => r.key === "stars_packs")?.value;
        const packs = Array.isArray(raw)
          ? raw.flatMap((p) => {
              const r = pack.safeParse({ popular: false, active: true, ...(p as object) });
              return r.success ? [r.data] : [];
            })
          : [];
        return {
          kind: "settings" as const,
          economy: {
            daily_coins: n("daily_coins", 5),
            free_key_per_day: n("free_key_per_day", 1),
            coins_per_key: n("coins_per_key", 10),
            referral_keys: n("referral_keys", 1),
            welcome_keys: n("welcome_keys", 2),
            welcome_coins: n("welcome_coins", 5),
          },
          packs,
        };
      }
      case "economy-save": {
        const cur = (must(await db.from("app_settings").select("value").eq("key", "economy").single())?.value ?? {}) as Record<string, unknown>;
        must(await db.from("app_settings").update({ value: { ...cur, ...op.economy } }).eq("key", "economy"));
        await log("economy_save", op.economy);
        return { kind: "ok" as const, message: "تم حفظ إعدادات الاقتصاد ✅" };
      }
      case "packs-save": {
        must(await db.from("app_settings").update({ value: op.packs }).eq("key", "stars_packs"));
        await log("packs_save", { count: op.packs.length, active: op.packs.filter((p) => p.active).length });
        return { kind: "ok" as const, message: "تم حفظ باقات النجوم ⭐" };
      }
    }
  });
