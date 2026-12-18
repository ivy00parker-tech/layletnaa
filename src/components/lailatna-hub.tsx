import { useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang, pickLang } from "@/lib/i18n";
import { haptic } from "@/lib/lailatna";
import { IntimacyDice, DailyQuestion, type DailyState } from "@/components/lailatna-games";
import type { Database } from "@/integrations/supabase/types";

export type GamePage = "rooms" | "dice" | "daily" | null;
const games = [
  { key: "rooms", emoji: "🚪", ar: "لعبة الغرف", en: "Rooms Game" },
  { key: "dice", emoji: "🎲", ar: "نرد المزاج السريع", en: "Intimacy Dice" },
  { key: "daily", emoji: "💬", ar: "سؤال اليوم", en: "Daily Question" },
] as const;
const categories = [
  { key: "truth_dare", emoji: "🔥", ar: "تحدي أو حقيقة", en: "Truth or Dare" },
  { key: "roleplay", emoji: "🎭", ar: "تمثيل الأدوار", en: "Role Play" },
  { key: "dominance", emoji: "⛓️", ar: "الجرأة والسيطرة", en: "Boldness & Control" },
] as const;
const levels = [
  { value: 1, ar: "المستوى 1 — تمهيد", en: "Level 1 — Warm-up" },
  { value: 2, ar: "المستوى 2 — إثارة", en: "Level 2 — Tease" },
  { value: 3, ar: "المستوى 3 — جرأة قصوى", en: "Level 3 — Extreme" },
];

export function GameHub({ onOpen }: { onOpen: (page: GamePage) => void }) {
  const { tr } = useLang();
  return <>
    <div className="page-title"><h1>{tr("الألعاب", "Games")}</h1></div>
    <div className="hub-list">{games.map((g) => (
      <Button variant="ghost" key={g.key} className={`hub-card hub-${g.key}`} onClick={() => { haptic(); onOpen(g.key); }}>
        <span className="hub-emoji" aria-hidden>{g.emoji}</span>
        <span className="hub-title">{tr(g.ar, g.en)}</span>
        <ChevronRight className="hub-chevron" />
      </Button>
    ))}</div>
  </>;
}

type Room = Database["public"]["Tables"]["rooms_config"]["Row"];
export function GamePages({ page, onBack, rooms, daily, linked, busy, onAnswer, onRoom, onPreview }: {
  page: GamePage; onBack: () => void; rooms: Room[]; daily: DailyState; linked: boolean;
  busy: boolean; onAnswer: (text: string) => void; onRoom: (id: string) => void;
  onPreview: (id: string) => void;
}) {
  const { lang, tr } = useLang();
  const [category, setCategory] = useState<string | null>(null);
  const selected = categories.find((c) => c.key === category);
  const current = games.find((g) => g.key === page);
  if (!current) return null;
  const Back = lang === "ar" ? ArrowRight : ArrowLeft;
  return <section className="game-overlay game-page" aria-label={tr(current.ar, current.en)}>
    <div className="game-page-inner">
      <header className="game-page-header">
        <Button variant="ghost" onClick={() => { haptic(); if (category) setCategory(null); else onBack(); }}><Back />{tr("رجوع", "Back")}</Button>
        <h1>{selected ? tr(selected.ar, selected.en) : tr(current.ar, current.en)}</h1>
      </header>
      {page === "dice" && <IntimacyDice />}
      {page === "daily" && <DailyQuestion daily={daily} linked={linked} busy={busy} onSubmit={onAnswer} />}
      {page === "rooms" && !selected && <div className="hub-list">{categories.map((c) => (
        <Button variant="ghost" key={c.key} className="hub-card" onClick={() => { haptic(); setCategory(c.key); }}>
          <span className="hub-emoji" aria-hidden>{c.emoji}</span>
          <span className="hub-title">{tr(c.ar, c.en)}<small>{rooms.filter((r) => r.category === c.key).length} {tr("غرف", "rooms")}</small></span>
          <ChevronRight className="hub-chevron" />
        </Button>
      ))}</div>}
      {page === "rooms" && selected && <>
        <h2 className="subtle mb-5">{tr("المستويات والإصدارات", "Levels & editions")}</h2>
        {levels.map((level) => {
          const list = rooms.filter((r) => r.category === selected.key && r.level === level.value);
          return <section key={level.value} className="room-level">
            <h2>{tr(level.ar, level.en)} <span className="text-gold">{"🔥".repeat(level.value)}</span></h2>
            {list.length === 0 && <p className="subtle">{tr("لا توجد غرف منشورة الآن.", "No published rooms yet.")}</p>}
            <div className="room-editions">{list.map((r) => <article key={r.id} className="room-edition">
              <span className="text-3xl" aria-hidden>{r.icon}</span>
              <h3>{pickLang(lang, r.title, r.title_en)}</h3>
              <p className="subtle">{pickLang(lang, r.description, r.description_en)}</p>
              <div className="flex items-center gap-2 text-gold text-sm"><KeyRound size={16} />{r.key_cost === 0 ? tr("مجانية", "Free") : `${r.key_cost} ${tr("مفاتيح", "keys")}`}</div>
              <div className="room-entry-actions">
                {linked && <Button disabled={busy} onClick={() => onRoom(r.id)}>{tr("العب مع شريكك", "Play together")}</Button>}
                <Button variant={linked ? "outline" : "default"} disabled={busy} onClick={() => onPreview(r.id)}>{tr("جرّب مجانًا", "Try free")}</Button>
              </div>
            </article>)}</div>
          </section>;
        })}
      </>}
    </div>
  </section>;
}
