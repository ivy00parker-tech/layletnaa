import type { Role } from "@/lib/lailatna";
import type { RoomState, Spice } from "@/components/lailatna-games";

export type PreviewCard = { id: string; prompt: string; card_text_en: string | null; partner_secret_hint: string | null; partner_secret_hint_en: string | null; tier: string; target_role: string; timer_seconds: number };
export type PreviewSession = { room: RoomState; cards: PreviewCard[]; index: number; turns: number };

function showCard(session: PreviewSession, index: number, role: Role, heat: number, now: number): PreviewSession {
  const card = session.cards[index];
  if (!card) return session;
  return { ...session, index, room: { ...session.room, card: card.prompt, cardEn: card.card_text_en, hint: card.partner_secret_hint, hintEn: card.partner_secret_hint_en, turnRole: card.target_role === "husband" || card.target_role === "wife" ? card.target_role : role, heat, unlockAt: new Date(now + card.timer_seconds * 1000).toISOString(), updatedAt: new Date(now).toISOString(), notice: null } };
}

export function startPreview(title: string, titleEn: string | null, cards: PreviewCard[], role: Role, now = Date.now()): PreviewSession | null {
  if (!cards.length) return null;
  const session: PreviewSession = { cards, index: 0, turns: 0, room: { id: "local-preview", title, titleEn, startedAt: new Date(now).toISOString(), turnRole: role, heat: 1, card: "", hint: null, hasHints: true, unlockAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(), notice: null } };
  return showCard(session, 0, role, 1, now);
}

/** Read-only rehearsal: no wallet state, server mutations or session rewards. */
export function previewAction(session: PreviewSession, action: Spice, text = "", now = Date.now()): PreviewSession {
  const role: Role = session.room.turnRole === "husband" ? "wife" : "husband";
  if (action === "time") return { ...session, room: { ...session.room, unlockAt: new Date(now + Math.max(1000, new Date(session.room.unlockAt).getTime() - now) * 2).toISOString() } };
  if (action === "calm") return showCard(session, session.index, role, 1, now);
  if (action === "command") return { ...session, turns: session.turns + 1, room: { ...session.room, card: text, cardEn: null, hint: null, hintEn: null, turnRole: role, unlockAt: new Date(now + 60000).toISOString(), updatedAt: new Date(now).toISOString() } };
  const heat = action === "fire" ? Math.min(3, session.room.heat + 1) : session.room.heat;
  let index = (session.index + 1) % session.cards.length;
  if (action === "fire") {
    const fiery = session.cards.findIndex((card, i) => i !== session.index && (card.tier === "fire" || card.tier === "hot"));
    if (fiery >= 0) index = fiery;
  }
  return showCard({ ...session, turns: session.turns + 1 }, index, role, heat, now);
}