import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Search, Send, Gift, Pencil, Plus, Trash2, Users, Heart, DoorOpen, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLang, pickLang } from "@/lib/i18n";
import { adminAction } from "@/lib/admin.functions";
import { AVATARS } from "@/lib/avatars";

type Op = Parameters<typeof adminAction>[0]["data"]["op"];
type Room = { id?: string; title: string; description: string; title_en: string | null; description_en: string | null; category: "truth_dare" | "roleplay" | "dominance"; level: number; icon: string; engine_type: "truth_or_dare" | "roleplay" | "questions"; key_cost: number; heat_level: number; has_secret_hints: boolean; published: boolean; cards?: number };
type Tier = "normal" | "spicy" | "black";
type Card = { id?: string; room_id: string; prompt: string; partner_secret_hint: string | null; card_text_en: string | null; partner_secret_hint_en: string | null; tier: Tier; target_role: "any" | "husband" | "wife"; timer_seconds: number };
type Pack = { name: string; stars: number; keys: number; coins: number; popular: boolean; active: boolean };
type Econ = Record<"daily_coins" | "free_key_per_day" | "coins_per_key" | "referral_keys" | "welcome_keys" | "welcome_coins", number>;
type Overview = { users: number; couples: number; activeRooms: number; purchases: number; logs: { id: string; action: string; created_at: string; details: unknown }[] };

const engines = { truth_or_dare: "صراحة أو جرأة", roleplay: "تقمّص أدوار", questions: "أسئلة" } as const;
const categories = { truth_dare: "تحدي أو حقيقة 🔥", roleplay: "تمثيل الأدوار 🎭", dominance: "الجرأة والسيطرة ⛓️" } as const;
const tiers = { normal: "عادي", spicy: "حار 🌶️", black: "أسود 🖤" } as const;
const roles = { any: "أي شريك", husband: "الزوج", wife: "الزوجة" } as const;
const actionNames: Record<string, string> = {
  grant_keys: "إهداء مفاتيح", user_gift: "هدية/رسالة لمستخدم", room_create: "إضافة غرفة", room_edit: "تعديل غرفة", room_delete: "حذف غرفة",
  card_create: "إضافة كارت", card_edit: "تعديل كارت", card_delete: "حذف كارت", cards_bulk: "إضافة كروت جماعية",
  economy_save: "تعديل الاقتصاد", packs_save: "تعديل الباقات",
};
const econLabels: Record<keyof Econ, string> = {
  daily_coins: "حد العملات اليومية", free_key_per_day: "المفتاح المجاني اليومي", coins_per_key: "عملات لكل مفتاح",
  referral_keys: "مفاتيح مكافأة الدعوة", welcome_keys: "مفاتيح الترحيب", welcome_coins: "عملات الترحيب",
};
const emptyRoom: Room = { title: "", description: "", title_en: null, description_en: null, category: "truth_dare", level: 1, icon: "🌙", engine_type: "truth_or_dare", key_cost: 0, heat_level: 1, has_secret_hints: false, published: false };
const sel = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

export function AdminDashboard({ initData, currentPin, isDemo }: { initData: string | null; currentPin: string; isDemo: boolean }) {
  const { lang, tr } = useLang();
  const fn = useServerFn(adminAction);
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (op: Op) => {
      if (!initData) {
        toast.error(tr("لوحة الأدمن تعمل داخل تيليجرام فقط"));
        return null;
      }
      setBusy(true);
      try {
        const r = await fn({ data: { initData, op, ...(currentPin ? { currentPin } : {}) } });
        if (r.kind === "ok") toast.success(tr(r.message));
        return r;
      } catch (e) {
        toast.error(e instanceof Error ? tr(e.message) : tr("حدث خطأ"));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [fn, initData, currentPin, lang],
  );
  if (isDemo || !initData)
    return <div className="empty-state"><h2> {tr("لوحة الأدمن")} </h2><p> {tr("افتح التطبيق من تيليجرام بحساب الأدمن لإدارة المحتوى.")} </p></div>;
  return (
    <Tabs defaultValue="overview" dir={lang === "ar" ? "rtl" : "ltr"} className="w-full">
      <TabsList className="grid w-full grid-cols-4 h-auto">
        <TabsTrigger value="overview" className="text-xs"> {tr("نظرة عامة")} </TabsTrigger>
        <TabsTrigger value="rooms" className="text-xs"> {tr("الغرف")} </TabsTrigger>
        <TabsTrigger value="cards" className="text-xs"> {tr("الكروت")} </TabsTrigger>
        <TabsTrigger value="economy" className="text-xs"> {tr("الاقتصاد")} </TabsTrigger>
      </TabsList>
      <TabsContent value="overview"><OverviewTab run={run} busy={busy} /></TabsContent>
      <TabsContent value="rooms"><RoomsTab run={run} busy={busy} /></TabsContent>
      <TabsContent value="cards"><CardsTab run={run} busy={busy} /></TabsContent>
      <TabsContent value="economy"><EconomyTab run={run} busy={busy} /></TabsContent>
    </Tabs>
  );
}
type Run = (op: Op) => Promise<Awaited<ReturnType<typeof adminAction>> | null>;

function OverviewTab({ run, busy }: { run: Run; busy: boolean }) {
  const { lang, tr } = useLang();
  const [o, setO] = useState<Overview | null>(null);
  const [target, setTarget] = useState("");
  const [keys, setKeys] = useState(3);
  const [usersOpen, setUsersOpen] = useState(false);
  const load = useCallback(async () => {
    const r = await run({ action: "overview" });
    if (r?.kind === "overview") setO(r);
  }, [run]);
  useEffect(() => { void load(); }, [load]);
  const kpis = [
    [tr("المستخدمون"), o?.users, Users], [tr("ثنائيات مرتبطة"), o?.couples, Heart],
    [tr("غرف نشطة الآن"), o?.activeRooms, DoorOpen], [tr("عمليات شراء بالنجوم"), o?.purchases, Star],
  ] as const;
  return (
    <div className="space-y-4 mt-4">
      <div className="grid grid-cols-2 gap-3">
        {kpis.map(([label, v, Icon]) => (
          <button type="button" key={tr(label)} className="panel !p-3 text-start" onClick={() => setUsersOpen(true)}>
            <Icon className="text-gold size-5" />
            <p className="text-2xl font-bold mt-1">{v ?? "…"}</p>
            <p className="subtle">{tr(label)}</p>
          </button>
        ))}
      </div>
      <Button variant="outline" className="w-full" onClick={() => setUsersOpen(true)}><Users /> {tr("المستخدمون: بحث وإهداء ورسائل", "Users: search, gift & message")}</Button>
      <UsersDialog open={usersOpen} onOpenChange={setUsersOpen} run={run} busy={busy} onChanged={load} />
      <div className="panel space-y-3">
        <h3 className="font-bold"> {tr("إهداء مفاتيح لثنائي 🎁")} </h3>
        <Input placeholder={tr("رمز الدعوة أو معرّف الثنائي")} value={target} onChange={(e) => setTarget(e.target.value)} />
        <div className="flex gap-2">
          <Input type="number" min={1} max={100} value={keys} onChange={(e) => setKeys(Number(e.target.value))} className="w-24" />
          <Button className="flex-1" disabled={busy || !target.trim() || keys < 1}
            onClick={async () => { if ((await run({ action: "grant-keys", target: target.trim(), keys }))?.kind === "ok") { setTarget(""); void load(); } }}>
            <Gift /> {tr("إهداء")} </Button>
        </div>
      </div>
      <div className="panel">
        <h3 className="font-bold mb-2"> {tr("آخر إجراءات الأدمن")} </h3>
        {!o?.logs.length && <p className="subtle"> {tr("لا توجد إجراءات بعد")} </p>}
        <ul className="space-y-2">
          {o?.logs.map((l) => (
            <li key={l.id} className="flex justify-between gap-2 text-sm border-b border-border pb-2">
              <span>{tr(actionNames[l.action] ?? l.action)}</span>
              <span className="subtle">{new Date(l.created_at).toLocaleString(lang)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function RoomsTab({ run, busy }: { run: Run; busy: boolean }) {
  const { lang, tr } = useLang();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [edit, setEdit] = useState<Room | null>(null);
  const [del, setDel] = useState<Room | null>(null);
  const load = useCallback(async () => {
    const r = await run({ action: "rooms" });
    if (r?.kind === "rooms") setRooms(r.rooms as Room[]);
  }, [run]);
  useEffect(() => { void load(); }, [load]);
  const set = (p: Partial<Room>) => setEdit((e) => (e ? { ...e, ...p } : e));
  return (
    <div className="space-y-3 mt-4">
      <Button className="w-full" onClick={() => setEdit({ ...emptyRoom })}><Plus /> {tr("غرفة جديدة")} </Button>
      {rooms.map((r) => (
        <div key={r.id} className="panel !p-3 flex items-center gap-3">
          <span className="text-2xl">{r.icon}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-bold truncate">{pickLang(lang, r.title, r.title_en)}</h3>
              <span className={`text-[10px] rounded-full px-2 py-0.5 ${r.published ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{r.published ? tr("منشورة") : tr("مسودة")}</span>
            </div>
            <p className="subtle">{tr(categories[r.category])} {tr("· م")} {r.level} · 🔑 {r.key_cost} · 🔥 {r.heat_level} · {r.cards ?? 0} {tr("كارت ·")} {tr(engines[r.engine_type])}</p>
          </div>
          <Button size="icon" variant="ghost" aria-label={tr("تعديل")} onClick={() => setEdit({ ...r })}><Pencil /></Button>
          <Button size="icon" variant="ghost" aria-label={tr("حذف")} className="text-destructive" onClick={() => setDel(r)}><Trash2 /></Button>
        </div>
      ))}
      <Dialog open={Boolean(edit)} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent dir={lang === "ar" ? "rtl" : "ltr"} className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{edit?.id ? tr("تعديل الغرفة") : tr("غرفة جديدة")}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input className="w-16 text-center" value={edit.icon} onChange={(e) => set({ icon: e.target.value })} aria-label={tr("الأيقونة")} />
                <Input placeholder={tr("عنوان الغرفة")} value={edit.title} onChange={(e) => set({ title: e.target.value })} />
              </div>
              <Textarea placeholder={tr("الوصف")} value={edit.description} onChange={(e) => set({ description: e.target.value })} />
              <Input dir="ltr" placeholder="English title (optional)" value={edit.title_en ?? ""} onChange={(e) => set({ title_en: e.target.value || null })} />
              <Textarea dir="ltr" placeholder="English description (optional)" value={edit.description_en ?? ""} onChange={(e) => set({ description_en: e.target.value || null })} />
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm"> {tr("الفئة")} <select className={sel} value={edit.category} onChange={(e) => set({ category: e.target.value as Room["category"] })}>
                    {Object.entries(categories).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
                  </select>
                </label>
                <label className="block text-sm"> {tr("المستوى")} <select className={sel} value={edit.level} onChange={(e) => set({ level: Number(e.target.value) })}>
                    {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-sm"> {tr("نوع اللعبة")} <select className={sel} value={edit.engine_type} onChange={(e) => set({ engine_type: e.target.value as Room["engine_type"] })}>
                  {Object.entries(engines).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm"> {tr("تكلفة المفاتيح (0–5)")} <select className={sel} value={edit.key_cost} onChange={(e) => set({ key_cost: Number(e.target.value) })}>
                    {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <label className="block text-sm"> {tr("مستوى الحرارة")} <select className={sel} value={edit.heat_level} onChange={(e) => set({ heat_level: Number(e.target.value) })}>
                    {[1, 2, 3].map((n) => <option key={n} value={n}>{"🔥".repeat(n)}</option>)}
                  </select>
                </label>
              </div>
              <label className="flex items-center justify-between text-sm"> {tr("تلميحات سرية للشريك")} <Switch checked={edit.has_secret_hints} onCheckedChange={(v) => set({ has_secret_hints: v })} /></label>
              <label className="flex items-center justify-between text-sm"> {tr("منشورة للجميع")} <Switch checked={edit.published} onCheckedChange={(v) => set({ published: v })} /></label>
            </div>
          )}
          <DialogFooter>
            <Button disabled={busy || !edit?.title.trim()} onClick={async () => {
              if (!edit) return;
              const { cards: _c, ...room } = edit;
              if ((await run({ action: "room-save", room }))?.kind === "ok") { setEdit(null); void load(); }
            }}> {tr("حفظ")} </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={Boolean(del)} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent dir={lang === "ar" ? "rtl" : "ltr"}>
          <AlertDialogHeader>
            <AlertDialogTitle> {tr("حذف «")} {del?.title} {tr("»؟")} </AlertDialogTitle>
            <AlertDialogDescription> {tr("سيتم حذف الغرفة وكل كروتها نهائيًا.")} </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel> {tr("إلغاء")} </AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={async () => {
              if (del?.id && (await run({ action: "room-delete", id: del.id }))?.kind === "ok") void load();
              setDel(null);
            }}> {tr("حذف")} </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CardsTab({ run, busy }: { run: Run; busy: boolean }) {
  const { lang, tr } = useLang();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState("");
  const [tier, setTier] = useState<Tier | "">("");
  const [cards, setCards] = useState<Card[]>([]);
  const [edit, setEdit] = useState<Card | null>(null);
  const [bulk, setBulk] = useState("");
  const [bulkTier, setBulkTier] = useState<Tier>("normal");
  useEffect(() => {
    void run({ action: "rooms" }).then((r) => {
      if (r?.kind === "rooms") { setRooms(r.rooms as Room[]); setRoomId((id) => id || r.rooms[0]?.id || ""); }
    });
  }, [run]);
  const load = useCallback(async () => {
    if (!roomId) return;
    const r = await run({ action: "cards", roomId, ...(tier ? { tier } : {}) });
    if (r?.kind === "cards") setCards(r.cards as Card[]);
  }, [run, roomId, tier]);
  useEffect(() => { void load(); }, [load]);
  const set = (p: Partial<Card>) => setEdit((e) => (e ? { ...e, ...p } : e));
  return (
    <div className="space-y-3 mt-4">
      <div className="grid grid-cols-2 gap-2">
        <select className={sel} value={roomId} onChange={(e) => setRoomId(e.target.value)} aria-label={tr("الغرفة")}>
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.icon} {pickLang(lang, r.title, r.title_en)}</option>)}
        </select>
        <select className={sel} value={tier} onChange={(e) => setTier(e.target.value as Tier | "")} aria-label={tr("المستوى")}>
          <option value=""> {tr("كل المستويات")} </option>
          {Object.entries(tiers).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
        </select>
      </div>
      <Button className="w-full" disabled={!roomId} onClick={() => setEdit({ room_id: roomId, prompt: "", partner_secret_hint: null, card_text_en: null, partner_secret_hint_en: null, tier: "normal", target_role: "any", timer_seconds: 60 })}><Plus /> {tr("كارت جديد")} </Button>
      <details className="panel !p-3">
        <summary className="font-bold cursor-pointer"> {tr("إضافة جماعية")} </summary>
        <Textarea className="mt-2 min-h-32" placeholder={tr("الصق الكروت هنا، كارت في كل سطر")} value={bulk} onChange={(e) => setBulk(e.target.value)} />
        <div className="flex gap-2 mt-2">
          <select className={sel} value={bulkTier} onChange={(e) => setBulkTier(e.target.value as Tier)}>
            {Object.entries(tiers).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
          </select>
          <Button disabled={busy || !bulk.trim() || !roomId} onClick={async () => {
            if ((await run({ action: "cards-bulk", roomId, tier: bulkTier, text: bulk }))?.kind === "ok") { setBulk(""); void load(); }
          }}> {tr("إضافة")} </Button>
        </div>
      </details>
      <p className="subtle">{cards.length} {tr("كارت")} </p>
      {cards.map((c) => (
        <div key={c.id} className="panel !p-3 flex gap-2 items-start">
          <div className="flex-1">
            <p className="text-sm">{pickLang(lang, c.prompt, c.card_text_en)}</p>
            <p className="subtle mt-1">{tr(tiers[c.tier])} · {tr(roles[c.target_role])} · ⏱ {c.timer_seconds} {tr("ث")} {c.partner_secret_hint ? tr(" · 🤫 تلميح") : ""}</p>
          </div>
          <Button size="icon" variant="ghost" aria-label={tr("تعديل")} onClick={() => setEdit({ ...c })}><Pencil /></Button>
          <Button size="icon" variant="ghost" aria-label={tr("حذف")} className="text-destructive" onClick={async () => {
            if (c.id && window.confirm(tr("حذف هذا الكارت؟")) && (await run({ action: "card-delete", id: c.id }))?.kind === "ok") void load();
          }}><Trash2 /></Button>
        </div>
      ))}
      <Dialog open={Boolean(edit)} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent dir={lang === "ar" ? "rtl" : "ltr"}>
          <DialogHeader><DialogTitle>{edit?.id ? tr("تعديل الكارت") : tr("كارت جديد")}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              <Textarea placeholder={tr("نص الكارت")} value={edit.prompt} onChange={(e) => set({ prompt: e.target.value })} />
              <Input placeholder={tr("تلميح سري للشريك (اختياري)")} value={edit.partner_secret_hint ?? ""} onChange={(e) => set({ partner_secret_hint: e.target.value || null })} />
              <Textarea dir="ltr" placeholder="English card text (optional)" value={edit.card_text_en ?? ""} onChange={(e) => set({ card_text_en: e.target.value || null })} />
              <Input dir="ltr" placeholder="English secret hint (optional)" value={edit.partner_secret_hint_en ?? ""} onChange={(e) => set({ partner_secret_hint_en: e.target.value || null })} />
              <div className="grid grid-cols-3 gap-2">
                <select className={sel} value={edit.tier} onChange={(e) => set({ tier: e.target.value as Tier })}>
                  {Object.entries(tiers).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
                </select>
                <select className={sel} value={edit.target_role} onChange={(e) => set({ target_role: e.target.value as Card["target_role"] })}>
                  {Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
                </select>
                <Input type="number" min={10} max={600} value={edit.timer_seconds} onChange={(e) => set({ timer_seconds: Number(e.target.value) })} aria-label={tr("المؤقت بالثواني")} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button disabled={busy || !edit?.prompt.trim()} onClick={async () => {
              if (edit && (await run({ action: "card-save", card: edit }))?.kind === "ok") { setEdit(null); void load(); }
            }}> {tr("حفظ")} </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EconomyTab({ run, busy }: { run: Run; busy: boolean }) {
  const { lang, tr } = useLang();
  const [econ, setEcon] = useState<Econ | null>(null);
  const [packs, setPacks] = useState<Pack[]>([]);
  useEffect(() => {
    void run({ action: "settings" }).then((r) => { if (r?.kind === "settings") { setEcon(r.economy); setPacks(r.packs); } });
  }, [run]);
  const setPack = (i: number, p: Partial<Pack>) => setPacks((ps) => ps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="space-y-4 mt-4">
      <div className="panel space-y-2">
        <h3 className="font-bold"> {tr("إعدادات الاقتصاد")} </h3>
        {econ && (Object.keys(econLabels) as (keyof Econ)[]).map((k) => (
          <label key={k} className="flex items-center justify-between gap-3 text-sm">{tr(econLabels[k])}
            <Input type="number" min={0} className="w-24" value={econ[k]} onChange={(e) => setEcon({ ...econ, [k]: Number(e.target.value) })} />
          </label>
        ))}
        <Button className="w-full" disabled={busy || !econ} onClick={() => econ && void run({ action: "economy-save", economy: econ })}> {tr("حفظ الاقتصاد")} </Button>
      </div>
      <div className="panel space-y-3">
        <h3 className="font-bold"> {tr("باقات النجوم ⭐")} </h3>
        {packs.map((p, i) => (
          <div key={i} className="space-y-2 border-b border-border pb-3">
            <Input placeholder={tr("اسم الباقة")} value={p.name} onChange={(e) => setPack(i, { name: e.target.value })} />
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs"> {tr("النجوم")} <Input type="number" min={1} value={p.stars} onChange={(e) => setPack(i, { stars: Number(e.target.value) })} /></label>
              <label className="text-xs"> {tr("المفاتيح")} <Input type="number" min={0} value={p.keys} onChange={(e) => setPack(i, { keys: Number(e.target.value) })} /></label>
              <label className="text-xs"> {tr("العملات")} <Input type="number" min={0} value={p.coins ?? 0} onChange={(e) => setPack(i, { coins: Number(e.target.value) })} /></label>
            </div>
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2"><Switch checked={p.popular} onCheckedChange={(v) => setPack(i, { popular: v })} /> {tr("الأكثر مبيعاً")} </label>
              <label className="flex items-center gap-2"><Switch checked={p.active} onCheckedChange={(v) => setPack(i, { active: v })} /> {tr("مفعّلة")} </label>
            </div>
          </div>
        ))}
        <Button variant="outline" className="w-full" onClick={() => setPacks((ps) => [...ps, { name: tr("باقة جديدة"), stars: 100, keys: 5, coins: 0, popular: false, active: true }])}><Plus /> {tr("باقة جديدة")} </Button>
        <Button className="w-full" disabled={busy || packs.some((p) => !p.name.trim() || p.stars < 1 || p.keys < 0 || (p.coins ?? 0) < 0 || p.keys + (p.coins ?? 0) < 1)} onClick={() => void run({ action: "packs-save", packs })}> {tr("حفظ الباقات")} </Button>
      </div>
    </div>
  );
}

type AdminUser = { id: string; tg_id: number; nickname: string; role: string; permanent_keys: number; free_key: number; daily_coins: number; vault_coins: number; avatar_id: string; invite: string | null; partner: string | null; partnerAvatar: string | null; owned: string[]; streak: number };

function UsersDialog({ open, onOpenChange, run, busy, onChanged }: { open: boolean; onOpenChange: (v: boolean) => void; run: Run; busy: boolean; onChanged: () => void }) {
  const { tr } = useLang();
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [pick, setPick] = useState<AdminUser | null>(null);
  const [gift, setGift] = useState({ keys: 0, coins: 0, avatarId: "", message: "" });
  const search = useCallback(async (text: string) => {
    const r = await run({ action: "users", q: text });
    if (r?.kind === "users") setUsers(r.users as AdminUser[]);
  }, [run]);
  useEffect(() => { if (open) void search(""); }, [open, search]);
  const send = async () => {
    if (!pick) return;
    const r = await run({ action: "user-gift", userId: pick.id, keys: gift.keys, coins: gift.coins, avatarId: gift.avatarId || null, message: gift.message });
    if (r?.kind === "ok") { setGift({ keys: 0, coins: 0, avatarId: "", message: "" }); setPick(null); void search(q); onChanged(); }
  };
  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setPick(null); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{pick ? pick.nickname : tr("المستخدمون", "Users")}</DialogTitle></DialogHeader>
        {!pick ? (
          <div className="space-y-3">
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(q); }}>
              <Input placeholder={tr("ابحث بالاسم أو رقم تيليجرام", "Search by name or Telegram ID")} value={q} onChange={(e) => setQ(e.target.value)} />
              <Button type="submit" size="icon" disabled={busy} aria-label={tr("بحث", "Search")}><Search /></Button>
            </form>
            {!users.length && <p className="subtle text-center">{tr("لا يوجد مستخدمون", "No users found")}</p>}
            <ul className="space-y-2">
              {users.map((u) => (
                <li key={u.id}>
                  <button type="button" className="panel !p-3 w-full text-start grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 items-center" onClick={() => setPick(u)}>
                    <img src={AVATARS.find((a) => a.id === u.avatar_id)?.image} alt="" className="size-10 rounded-full object-cover shrink-0" />
                    <span className="min-w-0">
                      <strong className="block truncate">{u.nickname} · {u.role === "husband" ? tr("زوج", "Husband") : tr("زوجة", "Wife")}</strong>
                      <span className="subtle text-xs block truncate">{u.partner ? `💞 ${u.partner}` : tr("غير مرتبط", "Not linked")} · ID {u.tg_id}</span>
                    </span>
                    <span className="text-xs text-end shrink-0">🔑 {u.permanent_keys + u.free_key}<br />🌙 {u.daily_coins + u.vault_coins}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="profile-pair">
              <figure><img src={AVATARS.find((a) => a.id === pick.avatar_id)?.image} alt="" /><figcaption>{pick.nickname}</figcaption></figure>
              <span aria-hidden="true">💞</span>
              <figure><img src={pick.partner ? AVATARS.find((a) => a.id === pick.partnerAvatar)?.image : undefined} alt="" /><figcaption>{pick.partner ?? tr("غير مرتبط", "Not linked")}</figcaption></figure>
            </div>
            <h3 className="font-bold text-sm">{tr("الأفاتارات المملوكة", "Owned avatars")} ({pick.owned.length})</h3>
            {pick.owned.length ? (
              <div className="owned-grid">{pick.owned.map((id) => { const a = AVATARS.find((x) => x.id === id); return a ? <figure key={id}><img src={a.image} alt="" /><figcaption>{tr(a.name, a.nameEn)}</figcaption></figure> : null; })}</div>
            ) : <p className="subtle text-sm">{tr("لم يشترِ أفاتارات بعد", "No purchased avatars yet")}</p>}
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="panel !p-2">🔑 {tr("مفاتيح", "Keys")}: {pick.permanent_keys} + {pick.free_key}</div>
              <div className="panel !p-2">🌙 {tr("عملات", "Coins")}: {pick.daily_coins} + {pick.vault_coins}</div>
              <div className="panel !p-2">💞 {pick.partner ?? tr("غير مرتبط", "Not linked")}</div>
              <div className="panel !p-2">🔥 {tr("السلسلة", "Streak")}: {pick.streak}</div>
              <div className="panel !p-2 col-span-2">ID {pick.tg_id}{pick.invite ? ` · ${tr("رمز الدعوة", "Invite")} ${pick.invite}` : ""}</div>
            </div>
            <h3 className="font-bold">{tr("أرسل هدية أو رسالة 🎁", "Send a gift or message 🎁")}</h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">{tr("مفاتيح", "Keys")}<Input type="number" min={0} max={500} value={gift.keys} onChange={(e) => setGift({ ...gift, keys: Math.max(0, Number(e.target.value)) })} /></label>
              <label className="text-sm">{tr("عملات", "Coins")}<Input type="number" min={0} max={5000} value={gift.coins} onChange={(e) => setGift({ ...gift, coins: Math.max(0, Number(e.target.value)) })} /></label>
            </div>
            <label className="text-sm block">{tr("أفاتار هدية", "Gift avatar")}
              <select className={sel} value={gift.avatarId} onChange={(e) => setGift({ ...gift, avatarId: e.target.value })}>
                <option value="">{tr("بدون", "None")}</option>
                {AVATARS.filter((a) => a.tier !== "free").map((a) => <option key={a.id} value={a.id}>{tr(a.name, a.nameEn)}</option>)}
              </select>
            </label>
            <Textarea maxLength={500} placeholder={tr("رسالة تصله على تيليجرام (اختياري)", "Message sent on Telegram (optional)")} value={gift.message} onChange={(e) => setGift({ ...gift, message: e.target.value })} />
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setPick(null)}>{tr("رجوع", "Back")}</Button>
              <Button disabled={busy || (!gift.keys && !gift.coins && !gift.avatarId && !gift.message.trim())} onClick={() => void send()}><Send /> {tr("إرسال", "Send")}</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
