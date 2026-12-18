import { sfx } from "./sfx";
export type Role = "husband" | "wife";
export const ADMIN_TELEGRAM_ID = 765802618;
export const WELCOME_BONUS = { permanent_keys: 2, vault_coins: 5 };
export function isPin(value: string) {
  return /^\d{4}$/.test(value);
}
export function isInvite(value: string) {
  return /^[A-Z0-9]{6}$/.test(value.toUpperCase());
}
export function isRoomCost(value: number) {
  return Number.isInteger(value) && value >= 0 && value <= 3;
}
export function welcomeBalance(granted: boolean, keys: number, coins: number) {
  return granted ? { permanent_keys: keys, vault_coins: coins } : { ...WELCOME_BONUS };
}
export interface TelegramApp {
  initData: string;
  initDataUnsafe?: { user?: { id: number; first_name: string }; start_param?: string };
  ready: () => void;
  expand: () => void;
  requestFullscreen?: () => void;
  safeAreaInset?: { top: number };
  contentSafeAreaInset?: { top: number };
  onEvent?: (e: string, cb: () => void) => void;
  openTelegramLink?: (url: string) => void;
  openInvoice?: (url: string, cb: (status: string) => void) => void;
  HapticFeedback?: {
    impactOccurred: (style: "light") => void;
    notificationOccurred: (type: "success" | "error") => void;
  };
}
declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramApp };
  }
}
export function telegram() {
  return typeof window !== "undefined" ? window.Telegram?.WebApp : undefined;
}
export function haptic(type: "light" | "success" | "error" = "light") {
  if (type !== "light") sfx(type);
  try {
    const feedback = telegram()?.HapticFeedback;
    if (type === "light") feedback?.impactOccurred("light");
    else feedback?.notificationOccurred(type);
  } catch {
    /* Browser-safe. */
  }
}
export const DAILY_QUESTIONS = [
  "ما اللحظة التي شعرت فيها أنك تحبني أكثر من أي وقت؟",
  "ما الشيء الذي تتمنى أن أفعله لك الليلة؟",
  "أي لمسة مني تجعلك تذوب فورًا؟",
  "لو كانت لنا ليلة بلا أي مسؤوليات، كيف ستبدأها؟",
  "ما الكلمة التي تحب أن تسمعها مني أكثر؟",
  "ما الذكرى بيننا التي تعيدها في خيالك كثيرًا؟",
  "ما المغامرة التي تحلم أن نجربها معًا؟",
];
/** Same question for both partners on the same UTC day. */
export function dailyQuestion(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000);
  return DAILY_QUESTIONS[day % DAILY_QUESTIONS.length] ?? DAILY_QUESTIONS[0]!;
}
export function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}
export const DAILY_QUESTIONS_EN = [
  "When did you feel you loved me more than ever?",
  "What do you wish I would do for you tonight?",
  "Which touch of mine melts you instantly?",
  "If we had a night with no responsibilities, how would you start it?",
  "Which word do you love hearing from me most?",
  "Which memory of us replays in your mind often?",
  "What adventure do you dream of trying together?",
];
export function dailyQuestionEn(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000);
  return DAILY_QUESTIONS_EN[day % DAILY_QUESTIONS_EN.length]!;
}
export const DICE_EN = {
  action: ["Kiss", "Whisper", "Massage", "Hug", "Touch", "Gaze"],
  area: ["Neck", "Lips", "Back", "Hands", "Ear", "Shoulders"],
  duration: ["10 seconds", "30 seconds", "1 minute", "2 minutes", "Until they say stop", "3 minutes"],
};
export const DICE = {
  action: ["قبلة", "همسة", "تدليك", "عناق", "لمسة", "نظرة"],
  area: ["الرقبة", "الشفاه", "الظهر", "اليدين", "الأذن", "الكتفين"],
  duration: ["10 ثوانٍ", "30 ثانية", "دقيقة", "دقيقتان", "حتى يقول توقف", "3 دقائق"],
};
export const SPICE_COSTS = { swap: 1, fire: 2, time: 2, command: 3 } as const;
/** Free key first, then permanent keys. */
export function spendKeys(free: number, permanent: number, cost: number) {
  if (free + permanent < cost) return null;
  const f = Math.min(free, cost);
  return { free_key: free - f, permanent_keys: permanent - (cost - f) };
}
/** Daily coins first, then vault coins. */
export function spendCoins(daily: number, vault: number, cost: number) {
  if (daily + vault < cost) return null;
  const d = Math.min(daily, cost);
  return { daily_coins: daily - d, vault_coins: vault - (cost - d) };
}
export const COUPON_PRESETS = ["مساج 20 دقيقة 💆", "سهرة على اختيارك 🌙", "طلب مفتوح بدون رفض 👑"] as const;
export const DAILY_REFILL = { daily_coins: 5, free_key: 1 };
/** Daily refill resets to the cap once per 24h; never stacks. */
export function refill(lastRefill: number | null, now: number) {
  return lastRefill === null || now - lastRefill >= 86400000 ? { ...DAILY_REFILL } : null;
}
export function keysForCoins(vault: number, rate = 10) {
  return vault >= rate ? { vault_coins: vault - rate, keys: 1 } : null;
}
/** ref_<tg_id> rewards only a different, existing referrer once. */
export function referrerFrom(startParam: string | undefined, selfTgId: number) {
  const m = /^ref_(\d{1,15})$/.exec(startParam ?? "");
  const id = m ? Number(m[1]) : null;
  return id && id !== selfTgId ? id : null;
}
/** Bulk-add parser: one Arabic card per non-empty line, trimmed, de-duplicated, max 300 chars, max 200 cards. */
export function parseBulkCards(text: string) {
  const seen = new Set<string>();
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && l.length <= 300 && !seen.has(l) && Boolean(seen.add(l)))
    .slice(0, 200);
}
export type StarPack = { name: string; stars: number; keys: number; coins: number; popular?: boolean; active?: boolean };
/** Only active packs are sold; indices into this list are used by invoices and the payment webhook. */
export function activePacks(value: unknown): StarPack[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((p) =>
    p && typeof p === "object" && typeof p.name === "string" && typeof p.stars === "number" && typeof p.keys === "number" && p.active !== false
      ? [{ name: p.name as string, stars: p.stars as number, keys: p.keys as number, coins: typeof p.coins === "number" ? (p.coins as number) : 0, popular: p.popular === true }]
      : [],
  );
}
