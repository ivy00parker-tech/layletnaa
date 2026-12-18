import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
const input = z.object({
  initData: z.string().min(1).max(12000),
  action: z.enum([
    "load",
    "onboard",
    "pair",
    "boundaries",
    "set-pin",
    "unlock",
    "reset-pin",
    "unlink",
    "room-open",
    "room-preview",
    "daily-claim",
    "room-act",
    "room-end",
    "daily-answer",
    "invoice",
    "simulate-purchase",
    "convert",
    "coupon-send",
    "coupon-redeem",
    "nudge",
    "rename",
    "avatar-select",
    "avatar-invoice",
    "avatar-buy",
  ]),
  packIndex: z.number().int().min(0).max(20).optional(),
  rewardKind: z.enum(["login", "answer"]).optional(),
  target: z.enum(["self", "partner", "ask"]).optional(),
  avatarId: z.string().regex(/^(free|premium|stars)-[1-5]$/).optional(),
  couponId: z.string().uuid().optional(),
  startParam: z.string().max(64).optional(),
  roomId: z.string().uuid().optional(),
  spice: z.enum(["done", "swap", "fire", "time", "command", "calm"]).optional(),
  text: z.string().trim().min(1).max(300).optional(),
  force: z.boolean().optional(),
  nickname: z.string().trim().min(1).max(30).optional(),
  role: z.enum(["husband", "wife"]).optional(),
  code: z
    .string()
    .regex(/^[a-zA-Z0-9]{6}$/)
    .optional(),
  pin: z
    .string()
    .regex(/^\d{4}$/)
    .optional(),
  currentPin: z
    .string()
    .regex(/^\d{4}$/)
    .optional(),
  boundaries: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
});
export const appAction = createServerFn({ method: "POST" })
  .inputValidator((data: z.input<typeof input>) => input.parse(data))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("ربط تيليجرام غير جاهز بعد");
    const { verifyTelegram } = await import("./telegram-verification");
    const identity = verifyTelegram(data.initData, token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { randomBytes, scryptSync, timingSafeEqual } = await import("node:crypto");
    let { data: user, error } = await db
      .from("users")
      .select("*")
      .eq("tg_id", identity.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (user && (!user.tg_verified || !user.tg_verified_at)) {
      const verified = await db.from("users").update({ tg_verified: true, tg_verified_at: new Date().toISOString() }).eq("id", user.id);
      if (verified.error) throw new Error(verified.error.message);
    }
    if (!user && data.action === "onboard") {
      if (!data.nickname || !data.role) throw new Error("اختر دورك واكتب اسمك");
      const result = await db.rpc("lailatna_onboard", {
        p_tg_id: identity.id,
        p_nickname: data.nickname,
        p_role: data.role,
      });
      if (result.error) throw new Error(result.error.message);
      const verified = await db.from("users").update({ tg_verified: true, tg_verified_at: new Date().toISOString() }).eq("tg_id", identity.id);
      if (verified.error) throw new Error(verified.error.message);
      user = (await db.from("users").select("*").eq("tg_id", identity.id).single()).data;
      if (user && data.avatarId) {
        if (!data.avatarId.startsWith("free-")) throw new Error("اختر أفاتار مجاني");
        const avatar = await db.rpc("lailatna_select_avatar", { p_user: user.id, p_avatar: data.avatarId });
        if (avatar.error) throw new Error(avatar.error.message);
      }
      const ref = /^ref_(\d{1,15})$/.exec(data.startParam ?? "");
      if (user && ref) await db.rpc("lailatna_referral", { p_user: user.id, p_ref_tg: Number(ref[1]) });
    }
    if (!user)
      return {
        needsOnboarding: true,
        locked: false,
        user: null,
        couple: null,
        partner: null,
        isAdmin: false,
        room: null,
        daily: null,
        ended: null,
        invoiceUrl: null,
        notified: null,
        coupons: [],
        referralLink: null,
        economy: null,
        ownedAvatars: [] as string[],
      };
    const checkPin = (pin: string) => {
      const [salt, hash] = (user?.pin_hash ?? "").split(":");
      if (!salt || !hash) return false;
      const value = scryptSync(pin, salt, 32);
      const saved = Buffer.from(hash, "hex");
      return value.length === saved.length && timingSafeEqual(value, saved);
    };
    // Never expose PIN hashes or couple data before successful unlock.
    if (user.pin_hash && !data.currentPin && !data.pin) {
      return {
        needsOnboarding: false,
        locked: true,
        user: null,
        couple: null,
        partner: null,
        isAdmin: false,
        room: null,
        daily: null,
        ended: null,
        invoiceUrl: null,
        notified: null,
        coupons: [],
        referralLink: null,
        economy: null,
        ownedAvatars: [] as string[],
      };
    }
    if (user.pin_hash) {
      if (user.pin_blocked_until && new Date(user.pin_blocked_until).getTime() > Date.now())
        throw new Error("محاولات كثيرة، انتظر خمس دقائق");
      if (!checkPin(data.currentPin ?? data.pin ?? "")) {
        const attempts = user.pin_attempts + 1;
        await db
          .from("users")
          .update({
            pin_attempts: attempts,
            pin_blocked_until: attempts >= 5 ? new Date(Date.now() + 300000).toISOString() : null,
          })
          .eq("id", user.id);
        throw new Error("الرمز غير صحيح");
      }
      await db.from("users").update({ pin_attempts: 0, pin_blocked_until: null }).eq("id", user.id);
    }
    if (data.action === "pair") {
      if (!data.code) throw new Error("أدخل رمز الدعوة");
      const result = await db.rpc("lailatna_pair", {
        p_user: user.id,
        p_code: data.code.toUpperCase(),
      });
      if (result.error) throw new Error(result.error.message);
    }
    // Preview reads only published catalog content, after Telegram/PIN verification.
    // Return before refill, room creation, spending, rewards or partner notifications.
    if (data.action === "room-preview") {
      if (!data.roomId) throw new Error("اختر غرفة");
      const catalog = await db.from("rooms_config").select("id,title,title_en").eq("id", data.roomId).eq("published", true).maybeSingle();
      if (catalog.error || !catalog.data) throw new Error("الغرفة غير متاحة");
      const cards = await db.from("cards_library").select("id,prompt,card_text_en,partner_secret_hint,partner_secret_hint_en,tier,target_role,timer_seconds").eq("room_id", data.roomId).order("id").limit(30);
      if (cards.error) throw new Error("تعذّر تحميل كروت التجربة");
      if (!cards.data?.length) throw new Error("لا توجد كروت في هذه الغرفة بعد");
      return { previewCards: cards.data, previewTitle: catalog.data.title, previewTitleEn: catalog.data.title_en };
    }
    if (data.action === "boundaries" && user.couple_id) {
      const result = await db
        .from("couples")
        .update({ boundaries_json: data.boundaries ?? [] })
        .eq("id", user.couple_id);
      if (result.error) throw new Error(result.error.message);
    }
    if (data.action === "set-pin") {
      if (!data.pin) throw new Error("أدخل أربعة أرقام");
      const salt = randomBytes(16).toString("hex");
      await db
        .from("users")
        .update({ pin_hash: `${salt}:${scryptSync(data.pin, salt, 32).toString("hex")}` })
        .eq("id", user.id);
    }
    if (data.action === "reset-pin")
      await db.from("users").update({ pin_hash: null }).eq("id", user.id);
    if (data.action === "unlink") {
      const r = await db.rpc("lailatna_unlink", { p_user: user.id });
      if (r.error) throw new Error(r.error.message);
    }
    let ended: boolean | null = null;
    if (data.action === "daily-claim" && !data.rewardKind) throw new Error("اختر مكافأة");
    // The RPC validates completion and credits exactly once under a per-user lock.
    const rewardResult = await db.rpc("lailatna_daily_rewards", { p_user: user.id, ...(data.action === "daily-claim" ? { p_claim: data.rewardKind } : {}) });
    if (rewardResult.error) throw new Error("تعذّر تحميل المكافآت اليومية");
    const { dailyRewardsSchema } = await import("./daily-rewards");
    let dailyRewards = dailyRewardsSchema.parse(rewardResult.data);
    let invoiceUrl: string | null = null;
    let partnerPing: string | null = null;
    const bot = await import("./telegram-bot.server");
    const { getRequest } = await import("@tanstack/react-start/server");
    const origin = new URL(getRequest().url).origin;
    const settings = (await db.from("app_settings").select("key,value").in("key", ["economy", "stars_packs"])).data ?? [];
    const economy = (settings.find((x) => x.key === "economy")?.value ?? {}) as Record<string, unknown>;
    const packs = bot.parsePacks(settings.find((x) => x.key === "stars_packs")?.value);
    const num = (k: string, d: number) => (typeof economy[k] === "number" ? (economy[k] as number) : d);
    const isAdminUser = async () =>
      Boolean((await db.from("user_roles").select("id").eq("user_id", user!.id).eq("role", "admin").maybeSingle()).data);
    await db.rpc("lailatna_refill", { p_user: user.id });
    // Gifts: "partner" = I pay, partner receives; "ask" = partner pays (via a bot message), I receive.
    const mode = data.target ?? "self";
    const early = user.couple_id ? (await db.from("couples").select("husband_id,wife_id").eq("id", user.couple_id).maybeSingle()).data : null;
    const mate = (user.role === "husband" ? early?.wife_id : early?.husband_id) ?? null;
    if (mode !== "self" && !mate) throw new Error("اربط حسابك بشريكك أولًا");
    const recipient = mode === "partner" ? mate! : user.id;
    const hookUp = () =>
      origin.includes("id-preview--")
        ? Promise.resolve(null)
        : bot.botCall("setWebhook", { url: `${origin}/api/public/telegram/webhook`, secret_token: bot.webhookSecret(), allowed_updates: ["pre_checkout_query", "message"] }).catch(() => null);
    let askSent: boolean | null = null;
    const deliver = async (url: string, label: string) => {
      if (mode !== "ask") return url;
      const mateTg = (await db.from("users").select("tg_id").eq("id", mate!).single()).data?.tg_id;
      askSent = false;
      if (mateTg)
        askSent = await bot
          .botCall("sendMessage", {
            chat_id: mateTg,
            text: `💝 ${user!.nickname} يطلب منك هدية: ${label}\nادفع الآن وستصله فورًا 🎁`,
            reply_markup: { inline_keyboard: [[{ text: "ادفع الهدية ⭐", url }]] },
          })
          .then(() => true, () => false);
      if (!askSent) throw new Error("تعذّر إرسال الطلب لشريكك");
      return null;
    };
    if (data.action === "avatar-invoice") {
      const avatar = (await db.from("avatar_catalog").select("id,stars").eq("id", data.avatarId ?? "").like("id", "stars-%").maybeSingle()).data;
      if (!avatar) throw new Error("الأفاتار غير متاح");
      const owned = await db.from("avatar_ownership").select("avatar_id").eq("user_id", recipient).eq("avatar_id", avatar.id).maybeSingle();
      if (owned.data) throw new Error("الأفاتار مملوك بالفعل");
      await hookUp();
      const link = await bot.botCall<string>("createInvoiceLink", {
        title: "أفاتار ليلتنا", description: mode === "self" ? "شخصية حصرية لحسابك في ليلتنا" : "هدية لشريكك في ليلتنا 🎁", payload: `avatar:${avatar.id}:${recipient}`, currency: "XTR", prices: [{ label: "أفاتار حصري", amount: avatar.stars }],
      });
      invoiceUrl = await deliver(link, "أفاتار حصري");
    }
    if (data.action === "invoice" || data.action === "simulate-purchase") {
      const pack = packs[data.packIndex ?? -1];
      if (!pack) throw new Error("الباقة غير متاحة");
      if (data.action === "invoice") {
        // Register the payment webhook from the public app address (never the private preview).
        await hookUp();
        const link = await bot.botCall<string>("createInvoiceLink", {
          title: pack.name,
          description: [pack.keys ? `${pack.keys} مفاتيح` : "", pack.coins ? `${pack.coins} عملة` : ""].filter(Boolean).join(" + ") + " لليالٍ أجمل",
          payload: `pack:${data.packIndex}:${recipient}`,
          currency: "XTR",
          prices: [{ label: pack.name, amount: pack.stars }],
        });
        invoiceUrl = await deliver(link, pack.name);
      } else {
        if (!(await isAdminUser())) throw new Error("محاكاة الشراء للأدمن فقط");
        await db.rpc("lailatna_credit_pack", { p_user: user.id, p_keys: pack.keys, p_coins: pack.coins, p_charge: `sim-${crypto.randomUUID()}` });
      }
    }
    if (data.action === "rename") {
      if (!data.nickname) throw new Error("اكتب اسمك");
      const r = await db.from("users").update({ nickname: data.nickname }).eq("id", user.id);
      if (r.error) throw new Error(r.error.message);
    }
    if (data.action === "avatar-select") {
      if (!data.avatarId) throw new Error("اختر أفاتار");
      const r = await db.rpc("lailatna_select_avatar", { p_user: user.id, p_avatar: data.avatarId });
      if (r.error) throw new Error(r.error.message);
    }
    if (data.action === "avatar-buy") {
      if (!data.avatarId) throw new Error("اختر أفاتار");
      if (mode === "ask") throw new Error("اطلب من شريكك الأفاتارات المدفوعة بالنجوم فقط");
      const r = mode === "partner"
        ? await db.rpc("lailatna_gift_avatar", { p_from: user.id, p_to: mate!, p_avatar: data.avatarId })
        : await db.rpc("lailatna_buy_avatar", { p_user: user.id, p_avatar: data.avatarId });
      if (!r.error && mode === "partner") partnerPing = `🎁 ${user.nickname} أهداك أفاتار جديد! افتح ليلتنا لتختاره`;
      if (r.error) throw new Error(r.error.message);
    }
    if (data.action === "convert") {
      const r = await db.rpc("lailatna_convert", { p_user: user.id, p_rate: num("coins_per_key", 10) });
      if (r.error) throw new Error(r.error.message);
    }
    if (data.action === "coupon-send") {
      if (!data.text) throw new Error("اختر كوبونًا");
      const { COUPON_PRESETS } = await import("./lailatna");
      const preset = (COUPON_PRESETS as readonly string[]).includes(data.text);
      const r = await db.rpc("lailatna_send_coupon", {
        p_user: user.id,
        p_title: data.text,
        p_cost: preset ? num("coupon_cost", 3) : num("custom_coupon_cost", 5),
      });
      if (r.error) throw new Error(r.error.message);
      partnerPing = `🎁 وصلك كوبون هدية من شريكك في ليلتنا: «${data.text}»`;
    }
    if (data.action === "coupon-redeem") {
      const r = await db
        .from("matches_and_coupons")
        .update({ status: "redeemed", redeemed_at: new Date().toISOString() })
        .eq("id", data.couponId ?? "")
        .eq("to_user", user.id)
        .eq("status", "sent")
        .select("title")
        .maybeSingle();
      if (r.error || !r.data) throw new Error("الكوبون غير متاح");
      partnerPing = `🎟️ شريكك قرر يستخدم كوبون «${r.data.title}»... جهّز نفسك ♥`;
    }
    if (data.action === "nudge") partnerPing = "💌 في حد بيفكر فيك الآن... افتح ليلتنا";
    if (data.action === "room-open") {
      if (!data.roomId) throw new Error("اختر غرفة");
      const r = await db.rpc("lailatna_room_open", { p_user: user.id, p_room: data.roomId });
      if (r.error) throw new Error(r.error.message);
      partnerPing = "✨ شريكك جهّزلك مفاجأة في ليلتنا وبيستناك...";
    }
    if (data.action === "room-act") {
      if (!data.spice) throw new Error("اختر إجراءً");
      const r = await db.rpc("lailatna_room_act", {
        p_user: user.id,
        p_action: data.spice,
        p_text: data.text ?? "",
      });
      if (r.error) throw new Error(r.error.message);
    }
    if (data.action === "room-end") {
      // Quick completion is a dev test shortcut reserved for admins.
      const admin = Boolean(
        (await db.from("user_roles").select("id").eq("user_id", user.id).eq("role", "admin").maybeSingle()).data,
      );
      const r = await db.rpc("lailatna_room_end", { p_user: user.id, p_force: Boolean(data.force && admin) });
      if (r.error) throw new Error(r.error.message);
      ended = Boolean(r.data);
    }
    if (data.action === "daily-answer" && user.couple_id) {
      if (!data.text) throw new Error("اكتب إجابتك");
      const { todayKey } = await import("./lailatna");
      const r = await db
        .from("daily_answers")
        .upsert(
          { couple_id: user.couple_id, user_id: user.id, day: todayKey(), answer: data.text },
          { onConflict: "couple_id,user_id,day", ignoreDuplicates: true },
        );
      if (r.error) throw new Error(r.error.message);
    }
    user = (await db.from("users").select("*").eq("id", user.id).single()).data;
    if (!user) throw new Error("تعذّر تحميل الحساب");
    if (!user.couple_id) {
      const r = await db
        .from("couples")
        .insert({
          invite_code: randomBytes(3).toString("hex").toUpperCase(),
          husband_id: user.role === "husband" ? user.id : null,
          wife_id: user.role === "wife" ? user.id : null,
        })
        .select()
        .single();
      if (r.error) throw new Error(r.error.message);
      await db.from("users").update({ couple_id: r.data.id }).eq("id", user.id);
      user.couple_id = r.data.id;
    }
    const couple = (await db.from("couples").select("*").eq("id", user.couple_id).single()).data;
    const partnerId = user.role === "husband" ? couple?.wife_id : couple?.husband_id;
    const partner = partnerId
      ? (
          await db
            .from("users")
            .select("id,nickname,role,permanent_keys,free_key,avatar_id")
            .eq("id", partnerId)
            .single()
        ).data
      : null;
    let notified: boolean | null = null;
    if (partnerPing && partnerId) {
      const target = (await db.from("users").select("tg_id").eq("id", partnerId).single()).data;
      notified = target ? await bot.notifyTelegram(target.tg_id, partnerPing, origin) : false;
    }
    const coupons =
      (
        await db
          .from("matches_and_coupons")
          .select("id,title,status,from_user,to_user,created_at")
          .eq("couple_id", user.couple_id)
          .order("created_at", { ascending: false })
          .limit(30)
      ).data ?? [];
    const botName = await bot.botUsername().catch(() => null);
    const referralLink = botName ? `https://t.me/${botName}?startapp=ref_${user.tg_id}` : null;
    const isAdmin = Boolean(
      (
        await db
          .from("user_roles")
          .select("id")
          .eq("user_id", user.id)
          .eq("role", "admin")
          .maybeSingle()
      ).data,
    );
    const session = (await db.from("active_rooms").select("*").eq("couple_id", user.couple_id).maybeSingle()).data;
    // The secret hint is only ever sent to the partner who is NOT performing the card.
    const roomEn = session
      ? (await db.from("rooms_config").select("title_en").eq("id", session.room_id).maybeSingle()).data
      : null;
    const cardEn = session?.current_card_id
      ? (await db.from("cards_library").select("card_text_en,partner_secret_hint_en").eq("id", session.current_card_id).maybeSingle()).data
      : null;
    const room = session
      ? {
          id: session.id,
          title: session.room_title,
          titleEn: roomEn?.title_en ?? null,
          cardEn: cardEn?.card_text_en ?? null,
          hintEn: session.turn_role !== user.role ? (cardEn?.partner_secret_hint_en ?? null) : null,
          startedAt: session.started_at,
          turnRole: session.turn_role,
          heat: session.heat_level,
          card: session.current_card_text,
          hint: session.turn_role !== user.role ? session.current_secret_hint : null,
          hasHints: session.has_secret_hints,
          unlockAt: session.timer_unlock_at,
          notice: session.notice,
          updatedAt: session.updated_at,
        }
      : null;
    const { todayKey } = await import("./lailatna");
    const answers =
      (await db.from("daily_answers").select("user_id,answer").eq("couple_id", user.couple_id).eq("day", todayKey()))
        .data ?? [];
    const mine = answers.find((a) => a.user_id === user?.id);
    const theirs = answers.find((a) => a.user_id !== user?.id);
    const daily = {
      mine: mine?.answer ?? null,
      partnerAnswered: Boolean(theirs),
      // Reveal the partner's answer only after both have submitted.
      theirs: mine && theirs ? theirs.answer : null,
    };
    if (data.action === "daily-answer" || data.action === "room-end") {
      const refreshedRewards = await db.rpc("lailatna_daily_rewards", { p_user: user.id });
      if (refreshedRewards.error) throw new Error("تعذّر تحديث المهام اليومية");
      dailyRewards = dailyRewardsSchema.parse(refreshedRewards.data);
    }
    const {
      pin_hash: _hash,
      pin_attempts: _attempts,
      pin_blocked_until: _blocked,
      ...safeUser
    } = user;
    return {
      needsOnboarding: false,
      locked: false,
      user: { ...safeUser, hasPin: Boolean(user.pin_hash) },
      couple,
      partner,
      isAdmin,
      room,
      daily,
      dailyRewards,
      ended,
      invoiceUrl,
      notified,
      askSent,
      coupons: coupons.map((c) => ({ id: c.id, title: c.title, status: c.status, mine: c.to_user === user?.id, createdAt: c.created_at })),
      referralLink,
      economy: { coinsPerKey: num("coins_per_key", 10), couponCost: num("coupon_cost", 3), customCouponCost: num("custom_coupon_cost", 5) },
      ownedAvatars: ((await db.from("avatar_ownership").select("avatar_id").eq("user_id", user.id)).data ?? []).map((row) => row.avatar_id),
    };
  });
