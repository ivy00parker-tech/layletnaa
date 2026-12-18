import portrait1 from "@/assets/character-1.asset.json";
import portrait2 from "@/assets/character-2.asset.json";
import portrait3 from "@/assets/character-3.asset.json";
import portrait4 from "@/assets/character-4.asset.json";
import portrait5 from "@/assets/character-5.asset.json";
import portrait6 from "@/assets/character-6.asset.json";
import portrait7 from "@/assets/character-7.asset.json";
import portrait8 from "@/assets/character-8.asset.json";
import portrait9 from "@/assets/character-9.asset.json";
import portrait10 from "@/assets/character-10.asset.json";
import portrait11 from "@/assets/character-11.asset.json";
import portrait12 from "@/assets/character-12.asset.json";
import portrait13 from "@/assets/character-13.asset.json";
import portrait14 from "@/assets/character-14.asset.json";
import portrait15 from "@/assets/character-15.asset.json";

export const AVATARS = [
  { id: "free-1", name: "آدم", nameEn: "Adam", tier: "free", image: portrait1.url },
  { id: "free-2", name: "ليلى", nameEn: "Layla", tier: "free", image: portrait2.url },
  { id: "free-3", name: "عمر", nameEn: "Omar", tier: "free", image: portrait3.url },
  { id: "free-4", name: "نور", nameEn: "Nour", tier: "free", image: portrait4.url },
  { id: "free-5", name: "سليم", nameEn: "Salim", tier: "free", image: portrait5.url },
  { id: "premium-1", name: "أميرة الورد", nameEn: "Rose Princess", tier: "premium", image: portrait6.url },
  { id: "premium-2", name: "أمير الزمرد", nameEn: "Emerald Prince", tier: "premium", image: portrait7.url },
  { id: "premium-3", name: "ملكة الورد", nameEn: "Rose Queen", tier: "premium", image: portrait8.url },
  { id: "premium-4", name: "الفارس الفضي", nameEn: "Silver Knight", tier: "premium", image: portrait9.url },
  { id: "premium-5", name: "ساحرة الذهب", nameEn: "Golden Enchantress", tier: "premium", image: portrait10.url },
  { id: "stars-1", name: "ملكة القمر", nameEn: "Moon Queen", tier: "stars", image: portrait11.url },
  { id: "stars-2", name: "ملك الشمس", nameEn: "Sun King", tier: "stars", image: portrait12.url },
  { id: "stars-3", name: "إمبراطورة الياقوت", nameEn: "Sapphire Empress", tier: "stars", image: portrait13.url },
  { id: "stars-4", name: "فارس النجوم", nameEn: "Star Knight", tier: "stars", image: portrait14.url },
  { id: "stars-5", name: "أميرة اللؤلؤ", nameEn: "Pearl Princess", tier: "stars", image: portrait15.url },
] as const;
export const FREE_AVATARS = AVATARS.filter((avatar) => avatar.tier === "free");
export const AVATAR_STARS: Record<string, number> = { "stars-1": 49, "stars-2": 99, "stars-3": 149, "stars-4": 199, "stars-5": 299 };
export const AVATAR_COINS: Record<string, number> = { "premium-1": 49, "premium-2": 99, "premium-3": 149, "premium-4": 199, "premium-5": 299 };
export function isFreeAvatar(id: string) { return FREE_AVATARS.some((avatar) => avatar.id === id); }
export function avatarImage(id?: string | null) { return AVATARS.find((avatar) => avatar.id === id)?.image ?? portrait1.url; }
