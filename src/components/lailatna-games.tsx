import { useEffect, useRef, useState } from "react";
import { Flame, Shield, RefreshCw, Hourglass, Crown, Check, X, Lock, LoaderCircle, Dices as DicesIcon } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { DICE, DICE_EN, SPICE_COSTS, dailyQuestion, dailyQuestionEn, haptic, type Role } from "@/lib/lailatna";
import { useLang, pickLang } from "@/lib/i18n";
import { avatarImage } from "@/lib/avatars";

export type RoomState = {
  id: string;
  title: string;
  titleEn?: string | null;
  cardEn?: string | null;
  hintEn?: string | null;
  startedAt: string;
  turnRole: string;
  heat: number;
  card: string;
  hint: string | null;
  hasHints: boolean;
  unlockAt: string;
  notice: string | null;
  updatedAt: string;
};
export type DailyState = { mine: string | null; partnerAnswered: boolean; theirs: string | null };
export type Spice = "done" | "swap" | "fire" | "time" | "command" | "calm";

function pick(list: string[]) {
  return list[Math.floor(Math.random() * list.length)] ?? list[0] ?? "";
}

export function IntimacyDice() {
  const { lang, tr } = useLang();
  const [idx, setIdx] = useState([0, 0, 0]);
  const [rolling, setRolling] = useState(false);
  const r = () => Math.floor(Math.random() * 6);
  function roll() {
    if (rolling) return;
    setRolling(true);
    haptic();
    let n = 0;
    const t = window.setInterval(() => {
      setIdx([r(), r(), r()]);
      haptic();
      if (++n >= 9) {
        window.clearInterval(t);
        setRolling(false);
        haptic("success");
      }
    }, 90);
  }
  const src = lang === "en" ? DICE_EN : DICE;
  const faces = [
    { label: tr("الفعل", "Action"), value: src.action[idx[0]!] },
    { label: tr("المكان / الأسلوب", "Area / Style"), value: src.area[idx[1]!] },
    { label: tr("المدة", "Duration"), value: src.duration[idx[2]!] },
  ];
  return (
    <div>
      <p className="subtle mb-5">{tr("ثلاث نردات: فعل + مكان + مدة", "Three dice: action + area + duration")}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {faces.map((f) => (
          <div key={f.label} className={`dice-big ${rolling ? "rolling" : ""}`}>
            <small>{f.label}</small>
            <strong>{f.value}</strong>
          </div>
        ))}
      </div>
      <Button size="lg" className="w-full" onClick={roll} disabled={rolling}>
        {rolling ? tr("يتدحرج...", "Rolling...") : tr("ارمِ النرد 🎲", "Roll the dice 🎲")}
      </Button>
    </div>
  );
}

export function DailyQuestion({
  daily,
  linked,
  busy,
  onSubmit,
}: {
  daily: DailyState;
  linked: boolean;
  busy: boolean;
  onSubmit: (answer: string) => void;
}) {
  const { lang, tr } = useLang();
  const [text, setText] = useState("");
  return (
    <div className="panel">
      <p className="text-lg font-semibold mb-5 leading-8">{lang === "en" ? dailyQuestionEn() : dailyQuestion()}</p>
      {!linked ? (
        <p className="subtle">{tr("اربطا حسابيكما لتجيبا معًا", "Link your accounts to answer together")}</p>
      ) : !daily.mine ? (
        <>
          <textarea
            className="form-field w-full min-h-28"
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tr("إجابتك تبقى مخفية حتى يجيب شريكك", "Your answer stays hidden until your partner answers")}
          />
          <Button className="w-full mt-3" disabled={busy || !text.trim()} onClick={() => onSubmit(text.trim())}>
            {tr("أرسل إجابتي", "Send my answer")}
          </Button>
        </>
      ) : (
        <div className="space-y-3">
          <div className="answer-box">
            <span className="subtle">{tr("إجابتك", "Your answer")}</span>
            <p>{daily.mine}</p>
          </div>
          <div className="answer-box">
            <span className="subtle">{tr("إجابة شريكك", "Partner's answer")}</span>
            {daily.theirs ? (
              <p>{daily.theirs}</p>
            ) : (
              <p className="subtle flex gap-2 items-center">
                <Lock size={14} /> {daily.partnerAnswered ? tr("تُكشف الآن...", "Revealing...") : tr("بانتظار إجابته", "Waiting for their answer")}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function useNow(ms = 500) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

function RoomButton({ onClick, children, className = "", ...props }: Omit<ButtonProps, "onClick"> & { onClick: () => void | Promise<void> }) {
  const [pending, setPending] = useState(false);
  const [pulse, setPulse] = useState(0);
  const inFlight = useRef(false);
  return (
    <Button {...props} className={`room-action ${className}`} aria-busy={pending} aria-disabled={pending || props.disabled} onClick={async () => {
      if (inFlight.current) return;
      haptic();
      setPulse((n) => n + 1);
      inFlight.current = true;
      setPending(true);
      try { await onClick(); } finally { inFlight.current = false; setPending(false); }
    }}>
      {children}
      {pending && <LoaderCircle className="room-action-spinner" aria-hidden="true" />}
      {pulse > 0 && <span key={pulse} className="room-press-wave" aria-hidden="true" />}
    </Button>
  );
}

export function ActiveRoom({
  room,
  role,
  coins,
  isAdmin,
  partnerName,
  onAct,
  onEnd,
  preview = false,
  previewTurns = 0,
  avatarId = "free-1",
  partnerAvatarId = "free-2",
}: {
  room: RoomState;
  role: Role;
  coins: number;
  busy: boolean;
  isAdmin: boolean;
  partnerName: string;
  onAct: (spice: Spice, text?: string) => void | Promise<void>;
  onEnd: (force: boolean) => void | Promise<void>;
  preview?: boolean;
  previewTurns?: number;
  avatarId?: string;
  partnerAvatarId?: string;
}) {
  const { lang, tr } = useLang();
  const now = useNow();
  const [command, setCommand] = useState("");
  const [commandOpen, setCommandOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const myTurn = room.turnRole === role;
  const left = Math.max(0, Math.ceil((new Date(room.unlockAt).getTime() - now) / 1000));
  const minutes = Math.floor((now - new Date(room.startedAt).getTime()) / 60000);
  useEffect(() => {
    if (room.notice) haptic("light");
  }, [room.updatedAt]);
  const spices: { key: Exclude<Spice, "done" | "calm">; label: string; Icon: typeof Flame }[] = [
    { key: "swap", label: tr("تبديل الكارت", "Swap card"), Icon: RefreshCw },
    { key: "fire", label: tr("كارت ناري", "Fire card"), Icon: Flame },
    { key: "time", label: tr("مضاعفة الوقت", "Double time"), Icon: Hourglass },
    { key: "command", label: tr("أمر حر", "Free command"), Icon: Crown },
  ];
  return (
    <div className="game-overlay active-room" role="dialog" aria-modal="true" aria-label={room.title}>
      <div className="active-room-inner">
      <div className="flex items-center justify-between mb-4">
        <RoomButton variant="ghost" size="icon" aria-label={tr("إنهاء الجلسة", "End session")} onClick={() => { if (preview) return onEnd(false); setConfirmEnd(true); }}>
          <X />
        </RoomButton>
        <h2 className="font-bold">{pickLang(lang, room.title, room.titleEn)}</h2>
        <RoomButton variant="outline" size="sm" className="calm-btn" onClick={() => onAct("calm")}>
          <Shield size={15} /> {tr("تهدئة", "Calm")}
        </RoomButton>
      </div>
      {preview && <div className="preview-banner"><DicesIcon /> <strong>{tr("تجربة فردية مجانية", "Free solo trial")}</strong><span>{tr("بدون خصم أو مكافآت", "No spending or rewards")}</span></div>}
      <div className="room-turn-strip">
        <img src={avatarImage(myTurn ? avatarId : partnerAvatarId)} alt="" />
        <div><strong>{preview ? tr("استكشف الدورين", "Explore both turns") : myTurn ? tr("دورك الآن", "Your turn now") : partnerName}</strong><span>{preview ? tr(`كروت مجرّبة: ${previewTurns}`, `Cards tried: ${previewTurns}`) : myTurn ? tr("لحظتك تبدأ هنا", "Your moment starts here") : tr("شريكك يلعب الآن", "Your partner is playing")}</span></div>
        <span className={`room-clock ${left === 0 ? "ready" : ""}`} role="timer"><Hourglass size={16} />{left > 0 ? `${left} ${tr("ث", "s")}` : tr("جاهز", "Ready")}</span>
      </div>
      <div className="heat-meter" aria-label={`${tr("مستوى الحرارة", "Heat level")} ${room.heat}`}>
        {[1, 2, 3].map((h) => (
          <span key={h} className={h <= room.heat ? "on" : ""}>
            🔥
          </span>
        ))}
        <span className="subtle ms-2">{tr("الحرارة", "Heat")} {room.heat}/3</span>
      </div>
      {room.notice && <div className="room-notice" role="status">{room.notice}</div>}
      <div className={`game-card heat-${room.heat}`} key={`${room.card}-${room.turnRole}`}>
        <span className="card-sparkle" aria-hidden="true">✦</span>
        <span className="card-badge">{myTurn ? tr("دورك أنت", "Your turn") : `${tr("دور", "Turn:")} ${partnerName}`}</span>
        <p className="card-text">{pickLang(lang, room.card, room.cardEn)}</p>
        {!myTurn && room.hint && (
          <div className="secret-hint">
            <Lock size={14} /> {tr("سر لك وحدك:", "Just for you:")} {pickLang(lang, room.hint, room.hintEn)}
          </div>
        )}
      </div>
      {myTurn || preview ? (
        <RoomButton className="w-full mt-4" size="lg" disabled={!preview && left > 0} onClick={() => onAct("done")}>
          {preview ? tr("الكارت التالي", "Next card") : left > 0 ? tr(`انتظر ${left} ث`, `Wait ${left}s`) : tr("تم التنفيذ ✅", "Done ✅")} <Check />
        </RoomButton>
      ) : (
        <p className="subtle text-center mt-4">{left > 0 ? tr(`المؤقت: ${left} ث`, `Timer: ${left}s`) : tr("بانتظار تنفيذ شريكك", "Waiting for your partner")}</p>
      )}
      <div className="section-heading mt-6">
        <h2>{tr("بهارات اللعب", "Spice it up")}</h2>
        <span className="subtle">{preview ? tr("مجانية في التجربة", "Free in trial") : `${tr("رصيدك", "Balance")} ${coins} 🌙`}</span>
      </div>
      <div className="spice-grid">
        {spices.map(({ key, label, Icon }) => (
          <RoomButton
            key={key}
            variant="outline"
            className={`spice-button spice-${key}`}
            disabled={!preview && coins < SPICE_COSTS[key]}
            aria-label={`${label} · ${SPICE_COSTS[key]} 🌙`}
            onClick={() => { if (key === "command") setCommandOpen((v) => !v); else return onAct(key); }}
          >
            <span className="spice-emblem"><Icon /></span>
            <span className="spice-label">{label}</span>
            <span className="spice-price">{preview ? tr("مجاني", "Free") : `${SPICE_COSTS[key]} 🌙`}</span>
          </RoomButton>
        ))}
      </div>
      {commandOpen && (
        <div className="mt-3 flex gap-2">
          <input
            className="form-field flex-1 min-w-0"
            maxLength={200}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder={tr("اكتب أمرك لشريكك", "Write your command")}
          />
          <RoomButton
            disabled={!command.trim() || (!preview && coins < SPICE_COSTS.command)}
            onClick={async () => {
              await onAct("command", command.trim());
              setCommand("");
              setCommandOpen(false);
            }}
          >
            {tr("أرسل", "Send")}
          </RoomButton>
        </div>
      )}
      <div className="mt-6 space-y-2">
        {!preview && <div className={`room-reward ${minutes >= 15 ? "ready" : ""}`}>
          <span aria-hidden="true">🌙</span>
          <span>{tr("مكافأة الجلسة", "Session reward")}<strong>{tr("+1 قمر لمحفظة كل شريك", "+1 moon to each partner’s wallet")}</strong></span>
          <span className="text-xs">{minutes >= 15 ? tr("جاهزة", "Ready") : `${Math.max(0, minutes)}/15`}</span>
        </div>}
        <RoomButton variant="outline" className="w-full" onClick={() => { if (preview) return onEnd(false); setConfirmEnd(true); }}>
          {preview ? tr("إنهاء التجربة", "End trial") : tr("إنهاء الجلسة", "End session")}
        </RoomButton>
        {isAdmin && (
          <RoomButton variant="ghost" className="w-full" onClick={() => onEnd(true)}>
            {tr("وضع الاختبار: محاكاة إكمال الجلسة", "Test mode: simulate completion")}
          </RoomButton>
        )}
        {!preview && <p className="subtle text-center text-xs">{tr("عند الإنهاء تُحذف الجلسة نهائيًا ولا يُحفظ شيء منها", "Ending deletes the session forever; nothing is kept")}</p>}
      </div>
      </div>
      {confirmEnd && <div className="room-exit-shade"><div className="modal-panel" role="alertdialog" aria-label={tr("إنهاء الجلسة؟", "End session?")}>
        <h2>{tr("إنهاء الجلسة؟", "End session?")}</h2>
        <p className="subtle mt-3">{minutes >= 15 ? tr("تُحذف الجلسة وتصل مكافأتها لمحفظة كل شريك.", "The session is deleted and both partners receive their reward.") : tr("لو أنهيت الآن، تُحذف الجلسة بدون مكافأة.", "Ending now deletes the session without a reward.")}</p>
        <div className="flex gap-3 mt-5"><Button variant="outline" onClick={() => setConfirmEnd(false)}>{tr("نكمل اللعب", "Keep playing")}</Button><RoomButton onClick={() => onEnd(false)}>{tr("إنهاء الآن", "End now")}</RoomButton></div>
      </div></div>}
    </div>
  );
}
