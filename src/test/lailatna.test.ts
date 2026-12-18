import { describe, expect, it } from "vitest";
import { ADMIN_TELEGRAM_ID, isPin, isInvite, isRoomCost, welcomeBalance } from "@/lib/lailatna";
import { verifyTelegram } from "@/lib/telegram-verification";
describe("Couple rules", () => {
  it("allows room costs only from zero to three keys", () => {
    for (const cost of [0, 1, 2, 3]) expect(isRoomCost(cost)).toBe(true);
    for (const cost of [-1, 4, 1.5]) expect(isRoomCost(cost)).toBe(false);
  });
  it("grants exactly two permanent keys once", () => {
    expect(welcomeBalance(false, 0, 0).permanent_keys).toBe(2);
    expect(welcomeBalance(true, 7, 9).permanent_keys).toBe(7);
  });
  it("grants exactly five vault coins once", () => {
    expect(welcomeBalance(false, 0, 0).vault_coins).toBe(5);
    expect(welcomeBalance(true, 7, 9).vault_coins).toBe(9);
  });
  it("requires a four digit PIN", () => {
    expect(isPin("1234")).toBe(true);
    expect(isPin("123")).toBe(false);
    expect(isPin("12345")).toBe(false);
    expect(isPin("abcd")).toBe(false);
  });
  it("requires a six character invite", () => {
    expect(isInvite("AB12CD")).toBe(true);
    expect(isInvite("AB12C")).toBe(false);
    expect(isInvite("AB12C!")).toBe(false);
  });
  it("uses the requested admin identity", () => {
    expect(ADMIN_TELEGRAM_ID).toBe(765802618);
  });
  it("rejects a forged Telegram admin identity", () => {
    expect(() => verifyTelegram("user=%7B%22id%22%3A765802618%7D&hash=aa", "test-only")).toThrow();
  });
});
import { spendKeys, spendCoins, SPICE_COSTS } from "@/lib/lailatna";
describe("Game economy", () => {
  it("spends the free key before permanent keys", () => {
    expect(spendKeys(1, 2, 2)).toEqual({ free_key: 0, permanent_keys: 1 });
    expect(spendKeys(0, 1, 2)).toBeNull();
  });
  it("spends daily coins before vault coins", () => {
    expect(spendCoins(1, 5, 3)).toEqual({ daily_coins: 0, vault_coins: 3 });
    expect(spendCoins(0, 1, 2)).toBeNull();
  });
  it("prices spice actions 1/2/2/3 coins", () => {
    expect(SPICE_COSTS).toEqual({ swap: 1, fire: 2, time: 2, command: 3 });
  });
});
import { refill, keysForCoins, referrerFrom } from "@/lib/lailatna";
describe("Wallet economy", () => {
  it("refills to 5 coins and 1 free key after 24 hours only", () => {
    expect(refill(null, 0)).toEqual({ daily_coins: 5, free_key: 1 });
    expect(refill(0, 86400000)).toEqual({ daily_coins: 5, free_key: 1 });
    expect(refill(0, 86399999)).toBeNull();
  });
  it("converts 10 vault coins into 1 key", () => {
    expect(keysForCoins(12)).toEqual({ vault_coins: 2, keys: 1 });
    expect(keysForCoins(9)).toBeNull();
  });
  it("rejects self referrals", () => {
    expect(referrerFrom("ref_42", 7)).toBe(42);
    expect(referrerFrom("ref_7", 7)).toBeNull();
    expect(referrerFrom("AB12CD", 7)).toBeNull();
  });
});
import { activePacks, parseBulkCards } from "@/lib/lailatna";
describe("admin helpers", () => {
  it("bulk add keeps one card per non-empty line without duplicates", () => {
    expect(parseBulkCards("أ\n\n  ب  \nأ\n")).toEqual(["أ", "ب"]);
  });
  it("disabled star packs are not sold", () => {
    expect(activePacks([{ name: "x", stars: 50, keys: 3, active: false }, { name: "y", stars: 120, keys: 8, popular: true }])).toEqual([
      { name: "y", stars: 120, keys: 8, coins: 0, popular: true },
    ]);
  });
});
