import { useRef, useState } from "react";
import { Gift, Check, ChevronRight, X, CalendarDays, MessageCircleHeart, Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import type { DailyRewards } from "@/lib/daily-rewards";

export function DailyMissions({ rewards, onClaim, onPlay }: { rewards: DailyRewards; onClaim: (kind: "login" | "answer") => Promise<void>; onPlay: (page: "rooms" | "daily") => void }) {
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const inFlight = useRef(false);
  const completed = Number(rewards.loginClaimed) + Number(rewards.answerClaimed) + Number(rewards.roomDone);
  async function claim(kind: "login" | "answer") {
    if (inFlight.current) return;
    inFlight.current = true; setPending(kind);
    try { await onClaim(kind); } finally { inFlight.current = false; setPending(null); }
  }
  return <>
    <Button variant="ghost" className="daily-missions-trigger" onClick={() => setOpen(true)}>
      <span className="mission-gift"><Gift /></span>
      <span><strong>{tr("مهام ومكافآت اليوم", "Daily missions & rewards")}</strong><small>{rewards.loginClaimed ? tr(`سلسلة دخولك: ${rewards.streak} يوم`, `Login streak: ${rewards.streak} days`) : tr(`هدية دخولك اليوم: ${rewards.loginReward} 🌙`, `Today's login gift: ${rewards.loginReward} 🌙`)}</small></span>
      <span className="mission-count">{completed}/3</span><ChevronRight size={18} />
    </Button>
    {open && <div className="missions-shade"><section className="missions-dialog" role="dialog" aria-modal="true" aria-label={tr("مهام اليوم", "Daily missions")}>
      <header><div><h2>{tr("كل يوم نقرّب أكثر", "Closer every day")}</h2><p>{tr(`اليوم ${rewards.streak} من سلسلة دخولك`, `Day ${rewards.streak} of your login streak`)}</p></div><Button variant="ghost" size="icon" aria-label={tr("إغلاق المهام", "Close missions")} onClick={() => setOpen(false)}><X /></Button></header>
      <div className="daily-streak-track">{Array.from({ length: 7 }, (_, i) => i + 1).map((day) => <div key={day} className={day === Math.min(rewards.streak, 7) ? "current" : day < Math.min(rewards.streak, 7) ? "past" : ""}><small>{tr("يوم", "Day")} {day}</small><span>🌙</span><strong>+{day}</strong></div>)}</div>
      <p className="mission-streak-note">{tr("بعد اليوم السابع: ٧ أقمار يوميًا مع استمرار الدخول. انقطاع يوم يعيد السلسلة للبداية.", "After day seven: 7 moons daily while your streak continues. Missing a day resets it.")}</p>
      <div className="mission-row"><CalendarDays /><div><h3>{tr("دخول اليوم", "Today's visit")}</h3><span>+{rewards.loginReward} 🌙</span></div><Button size="sm" disabled={rewards.loginClaimed || pending !== null} onClick={() => void claim("login")}>{rewards.loginClaimed ? <Check /> : pending === "login" ? tr("بيوصلك…", "Claiming…") : tr("استلم", "Claim")}</Button></div>
      <div className="mission-row"><MessageCircleHeart /><div><h3>{tr("جاوب سؤال اليوم", "Answer today's question")}</h3><span>+1 🌙</span></div><Button size="sm" variant="outline" disabled={rewards.answerClaimed || pending !== null} onClick={() => { if (rewards.answerAvailable) void claim("answer"); else { setOpen(false); onPlay("daily"); } }}>{rewards.answerClaimed ? <Check /> : pending === "answer" ? tr("بيوصلك…", "Claiming…") : rewards.answerAvailable ? tr("استلم", "Claim") : tr("العب", "Play")}</Button></div>
      <div className="mission-row"><Dices /><div><h3>{tr("كمّل جلسة مع شريكك", "Finish a session together")}</h3><span>{tr("١٥ دقيقة · +1 🌙 لكل شريك", "15 minutes · +1 🌙 each")}</span></div><Button size="sm" variant="outline" disabled={rewards.roomDone} onClick={() => { setOpen(false); onPlay("rooms"); }}>{rewards.roomDone ? <Check /> : tr("العب", "Play")}</Button></div>
      <footer>{tr("المكافآت لمحفظتك · يوم جديد الساعة ٠٠:٠٠ UTC", "Rewards go to your wallet · New day at 00:00 UTC")}</footer>
    </section></div>}
  </>;
}