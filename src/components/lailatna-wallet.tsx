import { useState } from "react";
import { Ticket, ArrowLeftRight, Gift, Copy, Send, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COUPON_PRESETS } from "@/lib/lailatna";
import { useLang } from "@/lib/i18n";
const PRESETS_EN = ["20-min massage 💆", "Evening of your choice 🌙", "Open wish, no refusal 👑"];

export type Coupon = { id: string; title: string; status: string; mine: boolean; createdAt: string };
export type Economy = { coinsPerKey: number; couponCost: number; customCouponCost: number };

export function WalletExtras({
  coupons,
  economy,
  vault,
  coins,
  linked,
  busy,
  referralLink,
  onConvert,
  onSend,
  onRedeem,
  onCopy,
  onShare,
}: {
  coupons: Coupon[];
  economy: Economy;
  vault: number;
  coins: number;
  linked: boolean;
  busy: boolean;
  referralLink: string | null;
  onConvert: () => void;
  onSend: (title: string) => void;
  onRedeem: (id: string) => void;
  onCopy: (text: string) => void;
  onShare: (text: string) => void;
}) {
  const { tr } = useLang();
  const [custom, setCustom] = useState("");
  const received = coupons.filter((c) => c.mine);
  const sent = coupons.filter((c) => !c.mine);
  return (
    <>
      <div className="panel mb-3">
        <div className="flex gap-2 items-center mb-2">
          <ArrowLeftRight className="text-gold" size={20} />
          <strong>{tr("تحويل العملات إلى مفاتيح", "Convert coins to keys")}</strong>
        </div>
        <p className="subtle mb-3">
          {tr(`${economy.coinsPerKey} عملات من الخزنة = مفتاح دائم واحد · لديك ${vault}`, `${economy.coinsPerKey} vault coins = 1 permanent key · you have ${vault}`)}
        </p>
        <Button className="w-full" disabled={busy || vault < economy.coinsPerKey} onClick={onConvert}>
          {tr("حوّل الآن", "Convert now")}
        </Button>
      </div>
      <div className="panel mb-3">
        <div className="flex gap-2 items-center mb-3">
          <Ticket className="text-gold" size={20} />
          <strong>{tr("كوبونات الهدايا", "Gift coupons")}</strong>
        </div>
        {!linked ? (
          <p className="subtle">{tr("اربطا حسابيكما لتتبادلا الكوبونات", "Link accounts to exchange coupons")}</p>
        ) : (
          <>
            <p className="subtle mb-2">{tr("أهدِ شريكك كوبونًا ·", "Gift your partner a coupon ·")} {economy.couponCost} {tr("عملات", "coins")}</p>
            <div className="grid gap-2 mb-3">
              {COUPON_PRESETS.map((t, i) => (
                <Button key={t} variant="outline" disabled={busy || coins < economy.couponCost} onClick={() => onSend(t)}>
                  {tr(t, PRESETS_EN[i] ?? t)}
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="form-field flex-1"
                maxLength={80}
                value={custom}
                placeholder={tr(`كوبون خاص · ${economy.customCouponCost} عملات`, `Custom coupon · ${economy.customCouponCost} coins`)}
                onChange={(e) => setCustom(e.target.value)}
              />
              <Button
                disabled={busy || !custom.trim() || coins < economy.customCouponCost}
                onClick={() => {
                  onSend(custom.trim());
                  setCustom("");
                }}
              >
                <Send size={15} />
              </Button>
            </div>
            <h3 className="font-semibold mt-5 mb-2">{tr("كوبونات وصلتك", "Received coupons")}</h3>
            {received.length === 0 && <p className="subtle">{tr("لا توجد كوبونات بعد", "No coupons yet")}</p>}
            {received.map((c) => (
              <div className="coupon" key={c.id}>
                <span>{c.title}</span>
                {c.status === "sent" ? (
                  <Button size="sm" disabled={busy} onClick={() => onRedeem(c.id)}>
                    {tr("استخدام الكوبون 🎟️", "Use coupon 🎟️")}
                  </Button>
                ) : (
                  <span className="subtle">{tr("مُستخدم ✓", "Used ✓")}</span>
                )}
              </div>
            ))}
            {sent.length > 0 && <h3 className="font-semibold mt-5 mb-2">{tr("أرسلتها", "Sent")}</h3>}
            {sent.map((c) => (
              <div className="coupon" key={c.id}>
                <span>{c.title}</span>
                <span className="subtle">{c.status === "sent" ? tr("بانتظار الاستخدام", "Not used yet") : tr("استُخدم ✓", "Used ✓")}</span>
              </div>
            ))}
          </>
        )}
      </div>
      <div className="panel mb-3">
        <div className="flex gap-2 items-center mb-2">
          <Gift className="text-gold" size={20} />
          <strong>{tr("دعوة الأصدقاء", "Invite friends")}</strong>
        </div>
        <p className="subtle mb-3">{tr("لكل صديق ينضم برابطك: مفتاح دائم هدية", "Each friend who joins with your link: 1 permanent key")}</p>
        {referralLink ? (
          <>
            <div className="answer-box text-xs mb-3" dir="ltr">
              {referralLink}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => onCopy(referralLink)}>
                <Copy size={15} /> {tr("نسخ", "Copy")}
              </Button>
              <Button onClick={() => onShare(referralLink)}>
                <Send size={15} /> {tr("مشاركة", "Share")}
              </Button>
            </div>
          </>
        ) : (
          <p className="subtle">{tr("يظهر رابطك عند فتح التطبيق من تيليجرام", "Your link appears when opened in Telegram")}</p>
        )}
      </div>
    </>
  );
}

export function StarsPack({
  pack,
  busy,
  isAdmin,
  onBuy,
  onSimulate,
}: {
  pack: { name: string; stars: number; keys: number; coins: number; popular?: boolean };
  busy: boolean;
  isAdmin: boolean;
  onBuy: () => void;
  onSimulate: () => void;
}) {
  const { tr } = useLang();
  return (
    <div className={`store-pack ${pack.popular ? "popular" : ""}`}>
      <span className="pack-symbol" aria-hidden="true">{pack.coins && pack.keys ? "🎁" : pack.coins ? "🌙" : "🔑"}</span>
      <strong className={`pack-amount ${pack.keys && pack.coins ? "bundle-amount" : ""}`}>
        {pack.keys > 0 && <span>🔑 {pack.keys}</span>}
        {pack.coins > 0 && <span>🌙 {pack.coins}</span>}
      </strong>
      <span className="pack-name">{pack.name}</span>
      <Button size="sm" className="pack-buy" disabled={busy} aria-label={`${tr("شراء", "Buy")} ${pack.name} · ${pack.stars} ⭐`} onClick={onBuy}>
        {pack.stars} <Star size={12} fill="currentColor" />
      </Button>
        {isAdmin && (
          <Button size="sm" variant="ghost" className="pack-simulate" disabled={busy} onClick={onSimulate}>
            {tr("محاكاة شراء ناجح", "Simulate purchase")}
          </Button>
        )}
    </div>
  );
}
