import { describe, expect, it } from "vitest";
import { previewAction, startPreview, type PreviewCard } from "@/lib/room-preview";

const cards: PreviewCard[] = [
  { id: "a", prompt: "أ", card_text_en: "A", partner_secret_hint: "سر", partner_secret_hint_en: "Hint", tier: "normal", target_role: "both", timer_seconds: 60 },
  { id: "b", prompt: "ب", card_text_en: "B", partner_secret_hint: null, partner_secret_hint_en: null, tier: "fire", target_role: "wife", timer_seconds: 90 },
];
describe("Solo room trial", () => {
  it("opens without a partner or any keys and allows next before the timer expires", () => {
    const session = startPreview("غرفة", null, cards, "husband", 1000);
    if (!session) throw new Error("Missing preview");
    expect(session.room.id).toBe("local-preview");
    const next = previewAction(session, "done", "", 2000);
    expect(next.room.card).toBe("ب");
    expect(next.room.turnRole).toBe("wife");
    expect(next.turns).toBe(1);
    expect(session.index).toBe(0);
  });
  it("isolates all spice actions from real wallets and sessions", () => {
    const session = startPreview("غرفة", null, cards, "husband", 1000);
    if (!session) throw new Error("Missing preview");
    for (const spice of ["swap", "fire", "time", "command", "calm"] as const) {
      const next = previewAction(session, spice, "أمر", 2000);
      expect(next.room.id).toBe("local-preview");
      expect(Object.keys(next).sort()).toEqual(["cards", "index", "room", "turns"]);
    }
    expect(previewAction(session, "fire", "", 2000).room.heat).toBe(2);
    expect(previewAction(session, "command", "أمر", 2000).room.card).toBe("أمر");
  });
  it("does not open an empty catalog", () => {
    expect(startPreview("غرفة", null, [], "wife")).toBeNull();
  });
});