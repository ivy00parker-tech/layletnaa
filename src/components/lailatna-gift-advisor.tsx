import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { suggestGift, type GiftIdea } from "@/lib/gift.functions";
import { AVATARS } from "@/lib/avatars";
import { useLang } from "@/lib/i18n";
import type { StarPack } from "@/lib/lailatna";

export function GiftAdvisor({ initData, packs, busy, onGift }: { initData: string | null; packs: StarPack[]; busy: boolean; onGift: (itemId: string) => void }) {
  const { lang, tr } = useLang();
  const ask = useServerFn(suggestGift);
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState(99);
  const [currency, setCurrency] = useState<"stars" | "coins">("stars");
  const [interests, setInterests] = useState("");
  const [loading, setLoading] = useState(false);
  const [idea, setIdea] = useState<GiftIdea | null>(null);
  const [error, setError] = useState("");
  async function submit() {
    if (!initData) return setError(tr("مستشار الهدايا يعمل داخل تيليجرام", "The gift advisor works inside Telegram"));
    setLoading(true); setError(""); setIdea(null);
    try {
      const r = await ask({ data: { initData, occasion, budget, currency, interests, lang } });
      if (r.idea) setIdea(r.idea); else setError(tr(r.error ?? "تعذّر اقتراح هدية، حاول مجددًا"));
    } catch {
      setError(tr("تعذّر اقتراح هدية، حاول مجددًا"));
    } finally { setLoading(false); }
  }
  const pack = idea?.itemId.startsWith("pack-") ? packs[Number(idea.itemId.slice(5))] : undefined;
  const avatar = AVATARS.find((a) => a.id === idea?.itemId);
  return (
    <details className="store-extras">
      <summary><Sparkles size={15} className="inline" /> {tr("مستشار الهدايا ✨", "Gift advisor ✨")}</summary>
      <div className="panel space-y-3 mt-2">
        <input className="form-field w-full" maxLength={120} value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder={tr("المناسبة (عيد جواز، اعتذار، مفاجأة...)", "Occasion (anniversary, apology, surprise...)")} aria-label={tr("المناسبة", "Occasion")} />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input className="form-field w-full" type="number" min={1} value={budget} onChange={(e) => setBudget(Math.max(1, Number(e.target.value) || 1))} aria-label={tr("الميزانية", "Budget")} />
          <select className="form-field" value={currency} onChange={(e) => setCurrency(e.target.value as "stars" | "coins")} aria-label={tr("العملة", "Currency")}>
            <option value="stars">⭐ {tr("نجوم", "Stars")}</option>
            <option value="coins">🌙 {tr("عملات", "Coins")}</option>
          </select>
        </div>
        <textarea className="form-field w-full min-h-20" maxLength={400} value={interests} onChange={(e) => setInterests(e.target.value)} placeholder={tr("اهتمامات شريكك وما يحبه", "Your partner's interests and likes")} aria-label={tr("اهتمامات الشريك", "Partner interests")} />
        <Button className="w-full" disabled={loading || !occasion.trim() || !interests.trim()} onClick={() => void submit()}>
          <Sparkles /> {loading ? tr("بنفكر في هدية...", "Thinking of a gift...") : tr("اقترح هدية", "Suggest a gift")}
        </Button>
        {error && <p className="subtle text-center">{error}</p>}
        {idea && (
          <div className="answer-box space-y-2 gift-idea">
            <div className="flex items-center gap-3">
              {avatar ? <img src={avatar.image} alt="" className="size-12 rounded-full object-cover shrink-0" /> : <span className="text-3xl shrink-0">🎁</span>}
              <strong className="min-w-0">{avatar ? tr(avatar.name, avatar.nameEn) : pack ? `${pack.name} · ${pack.stars}⭐` : idea.itemId}</strong>
            </div>
            <p>{idea.reason}</p>
            <p className="subtle">💌 {idea.message}</p>
            <Button className="w-full" disabled={busy} onClick={() => onGift(idea.itemId)}><Gift /> {tr("اهديها لشريكي", "Gift it to my partner")}</Button>
          </div>
        )}
      </div>
    </details>
  );
}
