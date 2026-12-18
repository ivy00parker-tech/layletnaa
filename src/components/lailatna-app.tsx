import { sfx } from "@/lib/sfx";
import { botLink } from "@/lib/bot.functions";
import { GiftAdvisor } from "@/components/lailatna-gift-advisor";
import { DailyMissions } from "@/components/lailatna-missions";
import type { DailyRewards } from "@/lib/daily-rewards";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Heart,
  Moon,
  Bell,
  KeyRound,
  Flame,
  ArrowLeft,
  Link2,
  Wallet,
  UsersRound,
  ShieldCheck,
  Copy,
  Send,
  X,
  LockKeyhole,
  Delete,
  Gift,
  Star,
  UserRound,
  Check,
  Plus,
  LogOut,
  MessageCircleHeart,
  Dices,
  Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { appAction } from "@/lib/lailatna.functions";
import { type StarPack, activePacks, haptic, telegram, isPin, isInvite, welcomeBalance, type Role } from "@/lib/lailatna";
import { ActiveRoom, type RoomState, type DailyState, type Spice } from "@/components/lailatna-games";
import { startPreview, previewAction, type PreviewSession } from "@/lib/room-preview";
import { AdminDashboard } from "@/components/lailatna-admin";
import { WalletExtras, StarsPack, type Coupon, type Economy } from "@/components/lailatna-wallet";
import { LangSwitch, useLang } from "@/lib/i18n";
import { GameHub, GamePages, type GamePage } from "@/components/lailatna-hub";
import { AvatarPicker, AvatarShop } from "@/components/lailatna-avatars";
import { avatarImage, AVATARS } from "@/lib/avatars";
import type { Database } from "@/integrations/supabase/types";

type View = "home" | "games" | "wallet" | "profile" | "admin";
type User = {
  id: string;
  nickname: string;
  role: Role;
  couple_id: string | null;
  permanent_keys: number;
  free_key: number;
  daily_coins: number;
  vault_coins: number;
  hasPin?: boolean;
  avatar_id?: string;
};
type Couple = {
  id: string;
  invite_code: string;
  streak: number;
  love_xp: number;
  boundaries_json: unknown;
  husband_id: string | null;
  wife_id: string | null;
};
type Partner = { avatar_id?: string; nickname: string; role: string; permanent_keys: number; free_key: number };
type Modal = "pair" | "onboard" | "pin" | "unlock" | "unlink" | "notifications" | null;
const titles: Record<View, string> = {
  home: "الرئيسية",
  games: "الألعاب",
  wallet: "المتجر",
  profile: "ملفنا",
  admin: "الأدمن",
};
const icons = {
  home: Heart,
  games: Dices,
  wallet: Wallet,
  profile: UsersRound,
  admin: ShieldCheck,
};
const demoUser = (role: Role): User => ({
  id: `demo-${role}`,
  nickname: role === "wife" ? "ليلى" : "آدم",
  role,
  couple_id: null,
  permanent_keys: 0,
  free_key: 0,
  daily_coins: 0,
  vault_coins: 0,
  hasPin: false,
  avatar_id: "free-1",
});
const demoCouple = (): Couple => ({
  id: "demo-couple",
  invite_code: "LOVE26",
  streak: 0,
  love_xp: 0,
  boundaries_json: [],
  husband_id: null,
  wife_id: null,
});

export function LailatnaApp() {
  const { lang, tr } = useLang();
  const [game, setGame] = useState<GamePage>(null);
  const call = useServerFn(appAction);
  const [view, setView] = useState<View>("home");
  const [user, setUser] = useState<User>(() => demoUser("wife"));
  const [couple, setCouple] = useState<Couple>(() => demoCouple());
  const [partner, setPartner] = useState<Partner | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isDemo, setIsDemo] = useState(true);
  const [tgChecked, setTgChecked] = useState(false);
  const [botUrl, setBotUrl] = useState<string | null>(null);
  const [demoRole, setDemoRole] = useState("wife");
  const [modal, setModal] = useState<Modal>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [nickname, setNickname] = useState("");
  const [newName, setNewName] = useState("");
  const [avatarId, setAvatarId] = useState<"free-1" | "free-2" | "free-3" | "free-4" | "free-5">("free-1");
  const [role, setRole] = useState<Role>("wife");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [demoPin, setDemoPin] = useState("");
  const [boundary, setBoundary] = useState("");
  const [rooms, setRooms] = useState<Database["public"]["Tables"]["rooms_config"]["Row"][]>([]);
  const [packs, setPacks] = useState<StarPack[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [demoWelcomeGranted, setDemoWelcomeGranted] = useState(false);
  const [resettingPin, setResettingPin] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const loadedOnce = useRef(false);
  const [buyFor, setBuyFor] = useState<"self" | "partner" | "ask">("self");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [preview, setPreview] = useState<PreviewSession | null>(null);
  const [daily, setDaily] = useState<DailyState>({ mine: null, partnerAnswered: false, theirs: null });
  const [dailyRewards, setDailyRewards] = useState<DailyRewards | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [ownedAvatars, setOwnedAvatars] = useState<string[]>([]);
  const [economy, setEconomy] = useState<Economy>({ coinsPerKey: 10, couponCost: 3, customCouponCost: 5 });
  const [referralLink, setReferralLink] = useState<string | null>(null);
  const linked = Boolean(partner);
  const activeRoom = preview?.room ?? room;
  const boundaries = Array.isArray(couple.boundaries_json)
    ? couple.boundaries_json.filter((s): s is string => typeof s === "string")
    : [];

  async function action(
    actionName: Parameters<typeof call>[0]["data"]["action"],
    extra: Partial<Parameters<typeof call>[0]["data"]> = {},
  ) {
    const tg = telegram();
    if (!tg?.initData) return;
    // Background sync ("load") must never toggle buttons, or controls flicker every poll.
    const silent = actionName === "load";
    if (!silent) {
      setBusy(true);
      setNotice("");
    }
    try {
      const result = await call({
        data: {
          initData: tg.initData,
          action: actionName,
          ...(currentPin ? { currentPin } : {}),
          ...extra,
        },
      });
      if (result.previewCards && result.previewTitle) {
        setPreview(startPreview(result.previewTitle, result.previewTitleEn ?? null, result.previewCards, user.role));
        setModal(null);
        return;
      }
      if (result.needsOnboarding) {
        setModal("onboard");
        return;
      }
      if (result.locked) {
        setModal("unlock");
        return;
      }
      if (result.user && result.couple) {
        setUser({ ...result.user, role: result.user.role as Role });
        setCouple(result.couple);
        setPartner(result.partner);
        setIsAdmin(result.isAdmin);
        setRoom(result.room);
        setCoupons(result.coupons);
        setOwnedAvatars(result.ownedAvatars);
        if (result.economy) setEconomy(result.economy);
        setReferralLink(result.referralLink);
        if (result.invoiceUrl) {
          const url = result.invoiceUrl;
          if (tg.openInvoice)
            tg.openInvoice(url, (status) => {
              if (status === "paid") {
                setNotice(tr("تمت عملية الشراء ✨ ستصلك مشترياتك خلال لحظات", "Payment complete ✨ Your purchase will arrive shortly"));
                window.setTimeout(() => void action("load"), 2500);
              } else if (status === "failed") setNotice(tr("لم تكتمل عملية الدفع"));
            });
          else window.open(url, "_blank", "noopener,noreferrer");
        }
        if (result.notified === false && actionName === "nudge") setNotice(tr("تعذّر إرسال النكزة الآن"));
        else if (actionName === "nudge") setNotice(tr("وصلت نكزتك 💌"));
        if (actionName === "convert") setNotice(tr("أضفنا مفتاحًا دائمًا 🔑"));
        if (actionName === "coupon-send") setNotice(tr("أرسلنا الكوبون لشريكك 🎁"));
        if (actionName === "simulate-purchase") setNotice(tr("محاكاة ناجحة: أضيفت المفاتيح"));
        if (result.askSent) setNotice(tr("أرسلنا طلبك لشريكك 💌 سيصلك إشعار عند الدفع", "Request sent 💌 You'll be notified when they pay"));
        if (actionName === "avatar-buy" && extra.target === "partner") setNotice(tr("أهديت شريكك أفاتار جديد 🎁", "You gifted your partner a new avatar 🎁"));
        if (result.daily) setDaily(result.daily);
        if (result.dailyRewards) {
          setDailyRewards(result.dailyRewards);
          if (result.dailyRewards.granted > 0) { sfx("reward"); setNotice(tr(`وصلت مكافأتك! +${result.dailyRewards.granted} 🌙 لمحفظتك`, `Reward received! +${result.dailyRewards.granted} 🌙 to your wallet`)); }
        }
        if (actionName === "room-end")
          setNotice(result.ended ? tr("انتهت الجلسة 💞 +1 سلسلة و+1 🌙 لمحفظة كل شريك", "Session complete 💞 +1 streak and +1 🌙 to each partner’s wallet") : tr("انتهت الجلسة وحُذفت نهائيًا"));
        if (!silent || !loadedOnce.current) setModal(null);
        else if (result.partner) setModal((m) => (m === "pair" ? null : m));
        const firstLoad = !loadedOnce.current;
        loadedOnce.current = true;
        setLoadError(false);
        if (
          (actionName === "onboard" || actionName === "load" || actionName === "unlock") &&
          !result.partner && (firstLoad || actionName !== "load")
        ) {
          setModal("pair");
          const start = tg.initDataUnsafe?.start_param;
          if (start && isInvite(start) && start.toUpperCase() !== result.couple.invite_code) {
            setCode(start);
            await action("pair", {
              code: start,
              ...(extra.currentPin ? { currentPin: extra.currentPin } : {}),
            });
          }
        }
      }
      if (!silent) {
        if (["room-end", "convert", "simulate-purchase", "avatar-buy", "coupon-send"].includes(actionName)) sfx("reward");
        haptic("success");
      }
    } catch (error) {
      if (!silent || !loadedOnce.current) {
        setNotice(error instanceof Error ? tr(error.message) : tr("تعذّر إتمام الطلب"));
        haptic("error");
      }
      if (silent && !loadedOnce.current) setLoadError(true);
    } finally {
      if (!silent) setBusy(false);
      setInitializing(false);
    }
  }

  useEffect(() => {
    const onTap = (e: PointerEvent) => {
      const b = (e.target as HTMLElement | null)?.closest("button, a, [role=button]");
      if (b && !(b as HTMLButtonElement).disabled) sfx("tap");
    };
    document.addEventListener("pointerdown", onTap);
    return () => document.removeEventListener("pointerdown", onTap);
  }, []);
  useEffect(() => {
    if (tgChecked && isDemo) void botLink().then((r) => setBotUrl(r.url)).catch(() => null);
  }, [tgChecked, isDemo]);
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-web-app.js";
    script.async = true;
    let initialized = false;
    const init = () => {
      if (initialized) return;
      const tg = telegram();
      try {
        tg?.ready();
        tg?.expand();
      } catch {
        /* safe */
      }
      if (tg?.initData && tg.initDataUnsafe?.user) {
        initialized = true;
        setIsDemo(false);
        setInitializing(true);
        void action("load");
      }
    };
    script.onload = () => { init(); setTgChecked(true); };
    script.onerror = () => setTgChecked(true);
    document.head.appendChild(script);
    init();
    return () => {
      script.remove();
    };
  }, []);
  useEffect(() => {
    void supabase
      .from("rooms_config")
      .select("*")
      .eq("published", true)
      .order("key_cost")
      .then(({ data, error }) => {
        if (data) setRooms(data);
        if (error) setNotice(tr("تعذّر تحميل الغرف، حاول مجددًا"));
      });
    void supabase
      .from("app_settings")
      .select("value")
      .eq("key", "stars_packs")
      .eq("is_public", true)
      .maybeSingle()
      .then(({ data }) => {
        setPacks(activePacks(data?.value));
      });
  }, []);
  useEffect(() => {
    if (isDemo || !user.couple_id || modal === "unlock" || modal === "onboard") return;
    const channel = supabase
      .channel(`couple-${user.couple_id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "couples", filter: `id=eq.${user.couple_id}` },
        () => {
          void action("load");
        },
      )
      .subscribe();
    const ring = supabase
      .channel(`room-${user.couple_id}`)
      .on("broadcast", { event: "room" }, () => void action("load"))
      .subscribe();
    // Telegram owns identity rather than Cloud Auth; poll the verified endpoint as a safe sync fallback.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void action("load");
    }, room ? 3000 : 12000);
    return () => {
      void supabase.removeChannel(channel);
      void supabase.removeChannel(ring);
      window.clearInterval(timer);
    };
  }, [isDemo, user.couple_id, currentPin, modal, Boolean(room)]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5500);
    return () => clearTimeout(timer);
  }, [notice]);

  function navigate(next: View) {
    haptic();
    setView(next);
    setGame(null);
  }
  function switchDemo(value: string) {
    setDemoRole(value);
    setIsAdmin(value === "admin");
    setUser(demoUser(value === "husband" ? "husband" : "wife"));
    setRole(value === "husband" ? "husband" : "wife");
    setPartner(null);
    setCouple(demoCouple());
    setDemoPin("");
    setCurrentPin("");
    setDemoWelcomeGranted(false);
    setView("home");
    setModal(null);
  }
  function openPair() {
    setCode("");
    setModal("pair");
  }
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(couple.invite_code);
      setNotice(tr("تم نسخ رمز دعوتك"));
      haptic("success");
    } catch {
      setNotice(`رمز دعوتك: ${couple.invite_code}`);
    }
  }
  function shareInvite() {
    const url = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(`ليلتنا أحلى سوا ♥ رمز دعوتي: ${couple.invite_code}`)}`;
    const tg = telegram();
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  }
  function pair() {
    if (!isInvite(code)) {
      setNotice(tr("أدخل رمزًا من ستة أحرف"));
      return;
    }
    if (isDemo) {
      if (code.toUpperCase() === couple.invite_code) {
        setNotice(tr("هذا رمز دعوتك، أدخل رمز شريكك"));
        return;
      }
      setPartner({
        nickname: user.role === "wife" ? tr("آدم") : tr("ليلى"),
        role: user.role === "wife" ? "husband" : "wife",
        permanent_keys: 2,
        free_key: 0,
      });
      setUser({
        ...user,
        couple_id: couple.id,
        ...welcomeBalance(demoWelcomeGranted, user.permanent_keys, user.vault_coins),
      });
      setDemoWelcomeGranted(true);
      setModal(null);
      setNotice(tr("ارتبط قلباكما ♥ هديتكما: مفتاحان و٥ عملات لكل منكما"));
      haptic("success");
    } else void action("pair", { code });
  }
  function saveBoundaries(next: string[]) {
    if (isDemo) {
      setCouple({ ...couple, boundaries_json: next });
      setNotice(tr("تم حفظ حدودكما"));
    } else void action("boundaries", { boundaries: next });
  }
  function addBoundary() {
    if (!boundary.trim()) return;
    if (boundaries.length >= 20) {
      setNotice(tr("الحد الأقصى ٢٠ حدًا"));
      return;
    }
    saveBoundaries([...boundaries, boundary.trim()]);
    setBoundary("");
  }
  async function submitPin(value: string) {
    if (!isPin(value)) return;
    if (isDemo) {
      if (modal === "unlock") {
        if (value !== demoPin) {
          setNotice(tr("الرمز غير صحيح"));
          setPin("");
          return;
        }
        setCurrentPin(value);
        if (resettingPin) {
          setDemoPin("");
          setUser({ ...user, hasPin: false });
          setResettingPin(false);
        }
        setModal(null);
      } else {
        setDemoPin(value);
        setUser({ ...user, hasPin: true });
        setModal(null);
        setNotice(tr("تم تفعيل قفل الخصوصية"));
      }
    } else {
      if (modal === "unlock") {
        setCurrentPin(value);
        await action(resettingPin ? "reset-pin" : "unlock", { pin: value, currentPin: value });
        setResettingPin(false);
      } else {
        await action("set-pin", { pin: value });
        setCurrentPin(value);
      }
    }
    setPin("");
  }
  function pressPin(digit: string) {
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    haptic();
    if (next.length === 4) void submitPin(next);
  }
  function unlink() {
    if (isDemo) {
      setPartner(null);
      setUser({ ...user, couple_id: null });
      setCouple({ ...couple, boundaries_json: [] });
      setModal(null);
      setNotice(tr("تم إلغاء الربط"));
    } else void action("unlink");
  }

  const stat = (
    label: string,
    value: string,
    caption: string,
    Icon: typeof Heart,
    color: string,
  ) => (
    <div className="stat">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${color}`}>
          <Icon size={18} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{caption}</small>
    </div>
  );
  const pageTitle = (title: string, subtitle: string) => (
    <div className="page-title">
      <h1>{tr(title)}</h1>
      <p>{tr(subtitle)}</p>
    </div>
  );

  // Outside Telegram there is no verified identity: send visitors to the bot instead of a demo.
  if (isDemo)
    return (
      <main className="tg-gate">
        <div className="panel text-center space-y-4 max-w-sm w-full">
          <div className="text-5xl">🌙</div>
          <h1 className="text-2xl font-bold">{tr("ليلتنا")}</h1>
          <p className="subtle">{tgChecked ? tr("سجّل دخولك عن طريق تيليجرام لتبدأ", "Sign in with Telegram to start") : tr("جارٍ التحميل...", "Loading...")}</p>
          {tgChecked && (
            <Button asChild size="lg" className="w-full" disabled={!botUrl}>
              <a href={botUrl ?? "#"} target="_blank" rel="noopener noreferrer">{tr("افتح في تيليجرام ✈️", "Open in Telegram ✈️")}</a>
            </Button>
          )}
        </div>
      </main>
    );

  return (
    <div className="app-shell" dir={lang === "ar" ? "rtl" : "ltr"}>
      <header className="app-header">
        <div className="brand">
          <Moon fill="currentColor" />
          <span>
            {tr("ليلتنا")}<span className="text-primary">.</span>
          </span>
        </div>
        <div className="header-tools">
          <button type="button" className="header-balance" aria-label={tr("رصيد المحفظة")} onClick={() => navigate("wallet")}>
            <span><KeyRound size={14} />{user.free_key + user.permanent_keys}</span>
            <span>🌙{user.daily_coins + user.vault_coins}</span>
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="icon-circle"
            aria-label={tr("الإشعارات")}
            onClick={() => setModal("notifications")}
          >
            <Bell size={19} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={`avatar ${user.role === "husband" ? "husband" : ""}`}
            aria-label={tr("ملفنا")}
            onClick={() => navigate("profile")}
          >
            <img src={avatarImage(user.avatar_id)} alt="" />
          </Button>
        </div>
      </header>
      {dailyRewards && !initializing && modal !== "unlock" && modal !== "onboard" && <DailyMissions rewards={dailyRewards} onClaim={(rewardKind) => action("daily-claim", { rewardKind })} onPlay={(page) => { setModal(null); setView("games"); setGame(page); }} />}
      {notice && (
        <div
          role="status"
          className="app-notice fixed inset-x-4 mx-auto max-w-md z-50 panel text-sm text-center"
        >
          {notice}
        </div>
      )}
      {loadError && !isDemo && (
        <div className="panel mt-6">
          <p> {tr("تعذّر فتح حسابك. افتح ليلتنا من تيليجرام ثم حاول مجددًا.")} </p>
          <Button className="mt-3" onClick={() => void action("load")}> {tr("إعادة المحاولة")} </Button>
        </div>
      )}
      <main
        className="view-enter"
        key={view}
        hidden={
          modal === "unlock" || (!isDemo && (initializing || modal === "onboard" || loadError))
        }
      >
        {view === "home" && (
          <>
            <div className="welcome-row">
              <div>
                <h1> {tr("مساء الحب،")} {user.nickname} <span className="text-wife">♡</span>
                </h1>
                <p> {tr("لحظة صغيرة اليوم.. تقرّبكما أكثر")} </p>
              </div>
              <span className={`connection ${!linked ? "text-muted-foreground" : ""}`}>
                {linked ? tr("متصلان") : tr("بانتظار شريكك")}
              </span>
            </div>
            {linked && (
              <Button
                variant="outline"
                className="w-full mb-4"
                disabled={busy}
                onClick={() => (isDemo ? setNotice(tr("وصلت نكزتك 💌 (تجربة)")) : void action("nudge"))}
              > {tr("نكز الشريك 💌")} </Button>
            )}
            <div className="stats-grid home-stats">
              {stat(
                tr("سلسلة الحب"),
                `${couple.streak} أيام`,
                tr("كل يوم معًا يصنع فرقًا"),
                Flame,
                "text-gold",
              )}
              {stat(tr("نقاط الحب"), `${couple.love_xp}`, tr("حكايتكما تبدأ من هنا"), Heart, "text-wife")}
            </div>
            <div className="couple-strip">
              <div className="avatars">
                <div className={`avatar ${user.role === "husband" ? "husband" : ""}`}>
                  <img src={avatarImage(user.avatar_id)} alt="" />
                </div>
                <div>
                  <div className="text-sm font-semibold">{user.nickname}</div>
                  <div className="subtle">{user.role === "wife" ? tr("الزوجة") : tr("الزوج")}</div>
                </div>
                <Link2 size={17} className="text-muted-foreground mx-1" />
                <div className={`avatar ${user.role === "wife" ? "husband" : ""}`}>
                  <img src={avatarImage(partner?.avatar_id)} alt="" />
                </div>
                <div>
                  <div className="text-sm font-semibold">{partner?.nickname ?? tr("شريكك")}</div>
                  <div className="subtle">{linked ? tr("قلبك الثاني") : tr("لم ينضم بعد")}</div>
                </div>
              </div>
              {linked ? (
                <span className="subtle" dir="ltr">
                  #{couple.id.slice(0, 8)}
                </span>
              ) : (
                <Button variant="ghost" size="sm" className="text-wife" onClick={openPair}> {tr("ربط الآن")} <ArrowLeft size={13} />
                </Button>
              )}
            </div>
            <div className="section-heading">
              <h2> {tr("مهام اليوم السريعة")} </h2>
              <span className="subtle"> {tr("شيء بسيط، أثر كبير")} </span>
            </div>
            <div className="task-row">
              <div className="stat-icon text-wife">
                <MessageCircleHeart size={22} />
              </div>
              <div className="task-text">
                <h3> {tr("كلمة حلوة تغيّر يومه")} </h3>
                <p className="subtle"> {tr("مهامكما اليومية.. قريبًا")} </p>
              </div>
              <LockKeyhole size={16} className="text-muted-foreground" />
            </div>
            <div className="flex justify-center gap-2 text-muted-foreground text-xs mt-7">
              <LockKeyhole size={12} />
              <span> {tr("حكايتكما خاصة.. وتبقى بينكما")} </span>
            </div>
          </>
        )}
        {view === "games" && (
          <GameHub onOpen={setGame} />
        )}
        {view === "wallet" && (
          <>
            <div className="page-title"><h1>{tr("المتجر")}</h1></div>
            <div className="buy-for" role="radiogroup" aria-label={tr("الشراء لمن؟", "Buying for")}>
              {([["self", tr("لي", "For me")], ["partner", tr("هدية لشريكي 🎁", "Gift partner 🎁")], ["ask", tr("اطلب من شريكي 💌", "Ask partner 💌")]] as const).map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={buyFor === k} className={buyFor === k ? "on" : ""}
                  onClick={() => (k !== "self" && !linked ? openPair() : setBuyFor(k))}>{label}</button>
              ))}
            </div>
            {buyFor !== "self" && <p className="subtle text-center mb-3">{buyFor === "partner" ? tr("أنت تدفع وتصل المشتريات لشريكك مباشرة", "You pay, your partner receives it") : tr("سيصل لشريكك طلب دفع، وتصلك المشتريات بعد دفعه", "Your partner gets a payment request; you receive it once they pay")}</p>}
            {packs.length ? (
              ([
                ["keys", tr("مفاتيح 🔑"), (p: StarPack) => p.keys > 0 && p.coins === 0],
                ["coins", tr("عملات 🌙"), (p: StarPack) => p.keys === 0 && p.coins > 0],
                ["bundle", tr("باقات العملات + المفاتيح 🎁"), (p: StarPack) => p.keys > 0 && p.coins > 0],
              ] as const).map(([k, title, match]) => {
                const list = packs.map((pack, packIndex) => ({ pack, packIndex })).filter(({ pack }) => match(pack));
                if (!list.length) return null;
                return (
                  <div key={k}>
                    <div className="section-heading">
                      <h2 className="flex items-center gap-2"><Star className="text-gold" size={19} /> {title}</h2>
                    </div>
                    <div className="store-grid">{list.map(({ pack, packIndex }) => (
                      <StarsPack
                        key={pack.name}
                        pack={pack}
                        busy={busy}
                        isAdmin={isAdmin}
                        onBuy={() => (isDemo ? setNotice(tr("الدفع بالنجوم يعمل داخل تيليجرام")) : void action("invoice", { packIndex, target: buyFor }))}
                        onSimulate={() => void action("simulate-purchase", { packIndex })}
                      />
                    ))}</div>
                  </div>
                );
              })
            ) : (
              <div className="panel text-center text-muted-foreground text-sm"> {tr("لا توجد باقات متاحة حاليًا")} </div>
            )}
            <AvatarShop owned={buyFor === "self" ? ownedAvatars : []} selected={user.avatar_id ?? "free-1"} busy={busy} onBuy={(id) => isDemo ? setNotice(tr("شراء الأفاتارات يعمل داخل تيليجرام", "Avatar purchases work inside Telegram")) : void action(id.startsWith("premium-") ? "avatar-buy" : "avatar-invoice", { avatarId: id, target: buyFor })} onSelect={(id) => void action("avatar-select", { avatarId: id })} />
            <GiftAdvisor initData={isDemo ? null : (telegram()?.initData ?? null)} packs={packs} busy={busy} onGift={(id) => {
              if (!linked) return openPair();
              if (id.startsWith("pack-")) void action("invoice", { packIndex: Number(id.slice(5)), target: "partner" });
              else void action(id.startsWith("premium-") ? "avatar-buy" : "avatar-invoice", { avatarId: id, target: "partner" });
            }} />
            <details className="store-extras"><summary>{tr("هدايا ومكافآت")}</summary>
            <WalletExtras
              coupons={coupons}
              economy={economy}
              vault={user.vault_coins}
              coins={user.daily_coins + user.vault_coins}
              linked={linked}
              busy={busy}
              referralLink={referralLink}
              onConvert={() => (isDemo ? setNotice(tr("التحويل يعمل داخل تيليجرام")) : void action("convert"))}
              onSend={(text) => (isDemo ? setNotice(tr("الكوبونات تعمل داخل تيليجرام")) : void action("coupon-send", { text }))}
              onRedeem={(couponId) => void action("coupon-redeem", { couponId })}
              onCopy={(t) => {
                void navigator.clipboard.writeText(t).then(() => setNotice(tr("تم نسخ الرابط")));
              }}
              onShare={(t) => {
                const url = `https://t.me/share/url?url=${encodeURIComponent(t)}&text=${encodeURIComponent(tr("جرّبوا ليلتنا ♥ مساحة خاصة للزوجين"))}`;
                const tg = telegram();
                if (tg?.openTelegramLink) tg.openTelegramLink(url);
                else window.open(url, "_blank", "noopener,noreferrer");
              }}
            />
            </details>
          </>
        )}
        {view === "profile" && (
          <>
            {pageTitle(tr("ملفنا"), tr("حكايتنا، حدودنا، ومساحتنا الآمنة"))}
            <div className="panel mb-4">
              <div className="profile-pair">
                <figure><img src={avatarImage(user.avatar_id)} alt="" /><figcaption>{user.nickname}</figcaption></figure>
                <span aria-hidden="true">💞</span>
                <figure className={linked ? "" : "opacity-50"}><img src={linked ? avatarImage(partner?.avatar_id) : avatarImage(undefined)} alt="" /><figcaption>{linked ? partner?.nickname : tr("لا يوجد شريك بعد", "No partner yet")}</figcaption></figure>
              </div>
              <h3 className="font-bold text-sm mt-4 mb-2">{tr("أفاتاراتي", "My avatars")} ({ownedAvatars.length})</h3>
              {ownedAvatars.length ? (
                <div className="owned-grid">{ownedAvatars.map((id) => { const a = AVATARS.find((x) => x.id === id); return a ? <figure key={id}><img src={a.image} alt="" /><figcaption>{tr(a.name, a.nameEn)}</figcaption></figure> : null; })}</div>
              ) : <p className="subtle text-sm">{tr("لم تشترِ أفاتارات بعد، تجدها في المتجر", "No avatars yet — find them in the Store")}</p>}
            </div>
            <div className="panel space-y-3 mb-4">
              <h3 className="font-bold">{tr("إعدادات الحساب")}</h3>
              <div className="flex items-center justify-between gap-3"><span>{tr("اللغة")}</span><LangSwitch /></div>
              <h3 className="text-sm">{tr("شخصيتك", "Your character")}</h3>
              <AvatarPicker selected={user.avatar_id ?? "free-1"} owned={ownedAvatars} busy={busy} onSelect={(id) => {
                if (isDemo) setUser({ ...user, avatar_id: id });
                else void action("avatar-select", { avatarId: id });
              }} />
              <label className="block text-sm" htmlFor="rename">{tr("اسمك")}</label>
              <div className="flex gap-2">
                <Input id="rename" maxLength={30} value={newName} placeholder={user.nickname} onChange={(e) => setNewName(e.target.value)} />
                <Button disabled={busy || !newName.trim() || newName.trim() === user.nickname} onClick={() => {
                  const n = newName.trim();
                  if (isDemo) { setUser({ ...user, nickname: n }); setNotice(tr("تم تغيير الاسم")); }
                  else void action("rename", { nickname: n });
                  setNewName("");
                }}>{tr("حفظ")}</Button>
              </div>
            </div>
            <div className="couple-strip">
              <div className="avatars">
                <div className={`avatar ${user.role === "husband" ? "husband" : ""}`}>
                  <img src={avatarImage(user.avatar_id)} alt="" />
                </div>
                <strong>
                  {user.nickname}
                  {linked ? ` و${partner?.nickname}` : ""}
                </strong>
              </div>
              <span className="connection">{linked ? tr("مرتبطان") : tr("غير مرتبط")}</span>
            </div>
            {!linked && (
              <Button className="mt-5" onClick={openPair}>
                <Link2 /> {tr("ربط شريك حياتك")} </Button>
            )}
            <div className="section-heading">
              <h2 className="flex gap-2 items-center">
                <ShieldCheck size={19} className="text-wife" /> {tr("حدودنا المشتركة")} </h2>
              <span className="subtle"> {tr("الراحة أولًا")} </span>
            </div>
            <p className="subtle mb-4">
              {boundaries.length ? tr("ما اتفقنا عليه معًا") : tr("لم تضيفا أي حدود بعد")}
            </p>
            {boundaries.map((item, i) => (
              <div className="wallet-row" key={`${item}-${i}`}>
                <div>
                  <Check size={16} className="text-success" />
                  <span className="text-sm break-words">{item}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`حذف الحد ${i + 1}`}
                  onClick={() => saveBoundaries(boundaries.filter((_, idx) => idx !== i))}
                >
                  <X size={15} />
                </Button>
              </div>
            ))}
            <form
              className="flex gap-2 mt-4"
              onSubmit={(e) => {
                e.preventDefault();
                addBoundary();
              }}
            >
              <input
                className="form-field"
                aria-label={tr("حد جديد")}
                placeholder={tr("أضيفا ما يجعلكما مرتاحين...")}
                maxLength={200}
                value={boundary}
                onChange={(e) => setBoundary(e.target.value)}
              />
              <Button
                size="icon"
                className="shrink-0 h-12 w-12"
                type="submit"
                aria-label={tr("إضافة حد")}
              >
                <Plus />
              </Button>
            </form>
            <div className="section-heading">
              <h2> {tr("الخصوصية والأمان")} </h2>
            </div>
            <div className="wallet-row">
              <div>
                <LockKeyhole className="text-wife" size={21} />
                <div>
                  <p> {tr("قفل الخصوصية")} </p>
                  <p className="subtle mt-1"> {tr("رمز شخصي من أربعة أرقام")} </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPin("");
                  setResettingPin(Boolean(user.hasPin));
                  setModal(user.hasPin ? "unlock" : "pin");
                }}
              >
                {user.hasPin ? tr("تعطيل") : tr("تفعيل")}
              </Button>
            </div>
            {user.hasPin && (
              <Button
                variant="ghost"
                className="mt-3"
                onClick={() => {
                  setPin("");
                  setResettingPin(false);
                  setModal("unlock");
                  setCurrentPin("");
                }}
              > {tr("قفل الآن")} <LockKeyhole />
              </Button>
            )}
            {linked && (
              <Button
                variant="outline"
                className="mt-8 text-destructive"
                onClick={() => setModal("unlink")}
              >
                <LogOut /> {tr("إلغاء ربط الشريك")} </Button>
            )}
          </>
        )}
        {view === "admin" && isAdmin && (
          <>
            {pageTitle(tr("لوحة الأدمن"), tr("نظرة عامة على ليلتنا"))}
            <div className="panel flex gap-3 items-center">
              <Crown className="text-gold" />
              <div>
                <h2 className="font-bold"> {tr("أهلًا بالمدير")} </h2>
                <p className="subtle mt-1">
                  {isDemo ? tr("معاينة تجريبية — لا تمنح صلاحيات حقيقية") : tr("حساب إدارة موثّق")}
                </p>
              </div>
            </div>
            <AdminDashboard initData={isDemo ? null : (telegram()?.initData ?? null)} currentPin={currentPin} isDemo={isDemo} />
          </>
        )}
      </main>
      {game && modal !== "unlock" && (
        <GamePages page={game} onBack={() => setGame(null)} rooms={rooms} daily={daily} linked={linked} busy={busy}
          onPreview={(roomId) => { void action("room-preview", { roomId }); }}
          onAnswer={(answer) => {
            if (isDemo) setDaily({ mine: answer, partnerAnswered: false, theirs: null });
            else void action("daily-answer", { text: answer });
          }}
          onRoom={(roomId) => {
            if (isDemo) setNotice(tr("افتحا الغرفة من تيليجرام لتلعبا على هاتفين"));
            else if (!linked) void action("room-preview", { roomId });
            else void action("room-open", { roomId });
          }} />
      )}
      {activeRoom && modal !== "unlock" && modal !== "onboard" && (
        <ActiveRoom
          room={activeRoom}
          role={user.role}
          coins={user.daily_coins + user.vault_coins}
          busy={busy}
          isAdmin={isAdmin && !preview}
          preview={Boolean(preview)}
          previewTurns={preview?.turns ?? 0}
          avatarId={user.avatar_id ?? "free-1"}
          partnerAvatarId={partner?.avatar_id ?? "free-2"}
          partnerName={partner?.nickname ?? tr("شريكك")}
          onAct={(spice: Spice, text?: string) => {
            if (preview) { setPreview((session) => session ? previewAction(session, spice, text) : null); haptic("success"); return; }
            return action("room-act", { spice, ...(text ? { text } : {}) });
          }}
          onEnd={(force) => { if (preview) { setPreview(null); return; } return action("room-end", { force }); }}
        />
      )}
      {isDemo && (
        <div className="dev-strip">
          <span> {tr("وضع التجربة")} </span>
          <select
            aria-label={tr("اختبار الحساب")}
            value={demoRole}
            onChange={(e) => switchDemo(e.target.value)}
          >
            <option value="wife"> {tr("الزوجة")} </option>
            <option value="husband"> {tr("الزوج")} </option>
            <option value="admin"> {tr("الأدمن · 765802618")} </option>
          </select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setNickname("");
              setModal("onboard");
            }}
          > {tr("بداية جديدة")} </Button>
        </div>
      )}
      <nav hidden={modal === "unlock"} className="bottom-nav" aria-label={tr("التنقل الرئيسي")}>
        <div className="nav-inner">
          {(["home", "games", "wallet", "profile", ...(isAdmin ? ["admin"] : [])] as View[]).map(
            (tab) => {
              const Icon = icons[tab];
              return (
                <Button
                  variant="ghost"
                  key={tab}
                  className={`nav-item ${view === tab ? "active" : ""}`}
                  onClick={() => navigate(tab)}
                  aria-current={view === tab ? "page" : undefined}
                >
                  <Icon fill={tab === "home" && view === tab ? "currentColor" : "none"} />
                  <span>{tr(titles[tab])}</span>
                </Button>
              );
            },
          )}
        </div>
      </nav>
      {modal && (
        <div className="modal-shade">
          <section
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "pair"
                ? tr("ربط الشريك")
                : modal === "onboard"
                  ? tr("مرحبًا بك")
                  : modal === "pin" || modal === "unlock"
                    ? tr("قفل الخصوصية")
                    : tr("ليلتنا")
            }
          >
            <div className="flex justify-between items-center mb-5">
              <Moon className="text-gold" />
              {modal !== "unlock" && (modal !== "onboard" || isDemo) && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={tr("إغلاق")}
                  onClick={() => setModal(null)}
                >
                  <X />
                </Button>
              )}
            </div>
            {modal === "onboard" && (
              <>
                <div className="flex justify-center mb-4"><LangSwitch /></div>
                <h2> {tr("أهلًا بك في ليلتنا ♡")} </h2>
                <p className="subtle mt-2"> {tr("لنبدأ حكايتكما.. من تكون؟")} </p>
                <div className="role-picker">
                  <Button
                    variant="outline"
                    className={role === "wife" ? "selected" : ""}
                    onClick={() => setRole("wife")}
                  >
                    <UserRound className="text-wife" /> {tr("أنا الزوجة")} </Button>
                  <Button
                    variant="outline"
                    className={role === "husband" ? "selected" : ""}
                    onClick={() => setRole("husband")}
                  >
                    <UserRound className="text-husband" /> {tr("أنا الزوج")} </Button>
                </div>
                <label className="block text-sm mb-2" htmlFor="nickname"> {tr("اسمك المفضل")} </label>
                <input
                  id="nickname"
                  className="form-field"
                  placeholder={tr("بماذا يناديك شريكك؟")}
                  maxLength={30}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                />
                <h3 className="text-sm mt-4">{tr("اختار شخصيتك", "Choose your character")}</h3>
                <AvatarPicker selected={avatarId} onSelect={(id) => { if (id === "free-1" || id === "free-2" || id === "free-3" || id === "free-4" || id === "free-5") setAvatarId(id); }} />
                <Button
                  disabled={busy || !nickname.trim()}
                  className="w-full mt-5"
                  onClick={() => {
                    if (isDemo) {
                      setUser({ ...demoUser(role), nickname: nickname.trim(), avatar_id: avatarId });
                      setCouple(demoCouple());
                      setPartner(null);
                      setModal("pair");
                    } else void action("onboard", { nickname, role, avatarId, ...(telegram()?.initDataUnsafe?.start_param ? { startParam: telegram()?.initDataUnsafe?.start_param } : {}) });
                  }}
                > {tr("نبدأ حكايتنا")} <ArrowLeft />
                </Button>
              </>
            )}
            {modal === "pair" && (
              <>
                <h2> {tr("قلبين.. ورمز واحد")} </h2>
                <p className="subtle mt-2"> {tr("أرسل رمزك لشريكك لتجتمعا هنا")} </p>
                <div className="invite-code" dir="ltr">
                  {couple.invite_code}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => void copyInvite()}>
                    <Copy /> {tr("نسخ الرمز")} </Button>
                  <Button className="flex-1" onClick={shareInvite}>
                    <Send /> {tr("إرسال الدعوة")} </Button>
                </div>
                <div className="text-center subtle my-6"> {tr("أو أدخل رمز شريكك")} </div>
                <input
                  className="form-field text-center"
                  dir="ltr"
                  aria-label={tr("رمز الشريك")}
                  placeholder="------"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <Button disabled={busy || code.length !== 6} className="w-full mt-4" onClick={pair}>
                  <Link2 /> {tr("ربط قلبينا")} </Button>
                <Button variant="outline" className="w-full mt-3" onClick={() => { setModal(null); setView("games"); setGame("rooms"); }}>
                  <Dices /> {tr("جرّب الغرف قبل ربط الشريك", "Try rooms before pairing")}
                </Button>
                <div className="text-center text-gold text-xs mt-6 flex justify-center gap-2">
                  <Gift size={15} /> {tr("هدية اللقاء: مفتاحان و٥ عملات لكل منكما")} </div>
              </>
            )}
            {(modal === "pin" || modal === "unlock") && (
              <>
                <div className="text-center">
                  <LockKeyhole className="text-wife mx-auto mb-4" size={35} />
                  <h2>{modal === "unlock" ? tr("حكايتكما في أمان") : tr("رمزك.. خصوصيتك")}</h2>
                  <p className="subtle mt-2">
                    {modal === "unlock" ? tr("أدخل رمزك لفتح مساحتكما") : tr("اختر رمزًا من أربعة أرقام")}
                  </p>
                </div>
                <div className="pin-dots" dir="ltr">
                  {[0, 1, 2, 3].map((i) => (
                    <span className={i < pin.length ? "filled" : ""} key={i} />
                  ))}
                </div>
                <div className="pin-grid" dir="ltr">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <Button disabled={busy} variant="secondary" key={d} onClick={() => pressPin(d)}>
                      {d}
                    </Button>
                  ))}
                  <span />
                  <Button disabled={busy} variant="secondary" onClick={() => pressPin("0")}>
                    0
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={tr("حذف رقم")}
                    onClick={() => setPin(pin.slice(0, -1))}
                  >
                    <Delete />
                  </Button>
                </div>
                {modal === "unlock" && (
                  <Button
                    variant="link"
                    className="w-full mt-5"
                    onClick={() => {
                      setResettingPin(true);
                      setNotice(tr("أدخل رمزك الحالي لإزالة قفل الخصوصية"));
                    }}
                  > {tr("إعادة ضبط القفل")} </Button>
                )}
              </>
            )}
            {modal === "unlink" && (
              <>
                <h2> {tr("إلغاء ربط الشريك؟")} </h2>
                <p className="text-sm text-muted-foreground leading-7 my-4"> {tr("ستنفصل مساحتكما المشتركة. تبقى عملاتك ومفاتيحك الشخصية، ولن تُمنح هدية الترحيب مرة أخرى.")} </p>
                <div className="flex gap-3">
                  <Button variant="destructive" disabled={busy} onClick={unlink}> {tr("نعم، إلغاء الربط")} </Button>
                  <Button variant="outline" onClick={() => setModal(null)}> {tr("نبقى سوا")} </Button>
                </div>
              </>
            )}
            {modal === "notifications" && (
              <div className="text-center py-5">
                <Bell className="mx-auto text-wife mb-4" size={34} />
                <h2> {tr("كل شيء هادئ الليلة")} </h2>
                <p className="subtle mt-3"> {tr("لا توجد إشعارات جديدة")} </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
