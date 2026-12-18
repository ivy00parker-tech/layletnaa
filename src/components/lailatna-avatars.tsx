import { Check, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AVATARS, AVATAR_STARS, AVATAR_COINS } from "@/lib/avatars";
import { useLang } from "@/lib/i18n";

export function AvatarPicker({ selected, busy = false, owned = [], onSelect }: { selected: string; busy?: boolean; owned?: string[]; onSelect: (id: string) => void }) {
  const { tr } = useLang();
  return <div className="avatar-picker" role="group" aria-label={tr("اختار شخصيتك", "Choose your character")}>
    {AVATARS.filter((avatar) => avatar.tier === "free" || owned.includes(avatar.id)).map((avatar) => <Button key={avatar.id} variant="ghost" className={`avatar-choice ${selected === avatar.id ? "selected" : ""}`} disabled={busy} aria-label={tr(avatar.name, avatar.nameEn)} aria-pressed={selected === avatar.id} onClick={() => onSelect(avatar.id)}>
      <img src={avatar.image} alt="" />
      {selected === avatar.id && <span className="avatar-check"><Check size={12} /></span>}
    </Button>)}
  </div>;
}

export function AvatarShop({ owned, selected, busy, onBuy, onSelect }: { owned: string[]; selected: string; busy: boolean; onBuy: (id: string) => void; onSelect: (id: string) => void }) {
  const { tr } = useLang();
  return <section className="avatar-shop">
    <div className="section-heading"><h2>{tr("شراء الأفاتارات", "Avatar shop")}</h2></div>
    {(["premium", "stars"] as const).map((tier) => <div key={tier}>
      <h3 className="avatar-tier">{tier === "premium" ? tr("بعملات اللعبة 🌙", "Game coins 🌙") : tr("بنجوم تيليجرام ⭐", "Telegram Stars ⭐")}</h3>
      <div className="store-grid">
        {AVATARS.filter((avatar) => avatar.tier === tier).map((avatar) => <div className="avatar-product" key={avatar.id}>
          <img src={avatar.image} alt={tr(avatar.name, avatar.nameEn)} loading="lazy" />
          <strong>{tr(avatar.name, avatar.nameEn)}</strong>
          {owned.includes(avatar.id) ? <Button size="sm" variant="outline" disabled={busy || selected === avatar.id} onClick={() => onSelect(avatar.id)}>{selected === avatar.id ? <Check size={12} /> : null}{selected === avatar.id ? tr("مختار", "Selected") : tr("استخدام", "Use")}</Button> :
            <Button size="sm" variant={tier === "stars" ? "default" : "outline"} disabled={busy} onClick={() => onBuy(avatar.id)} aria-label={`${tr("شراء", "Buy")} ${tr(avatar.name, avatar.nameEn)}`}>
              {tier === "stars" ? <>{AVATAR_STARS[avatar.id]} <Star size={12} /></> : <>{AVATAR_COINS[avatar.id]} 🌙</>}
            </Button>}
        </div>)}
      </div>
    </div>)}
  </section>;
}