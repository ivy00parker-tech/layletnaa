import { describe, expect, it } from "vitest";
import { AVATARS, FREE_AVATARS, isFreeAvatar, AVATAR_STARS, AVATAR_COINS } from "@/lib/avatars";

describe("Avatar catalog", () => {
  it("prices Telegram Stars avatars from 49 through 299", () => {
    expect(Object.values(AVATAR_STARS)).toEqual([49, 99, 149, 199, 299]);
  });
  it("prices game-coin avatars from 49 through 299", () => {
    expect(Object.values(AVATAR_COINS)).toEqual([49, 99, 149, 199, 299]);
  });
  it("offers exactly five free characters", () => {
    expect(FREE_AVATARS).toHaveLength(5);
    expect(FREE_AVATARS.map((a) => a.id)).toEqual(["free-1", "free-2", "free-3", "free-4", "free-5"]);
  });
  it("offers five game-coin and five Telegram Stars characters", () => {
    expect(AVATARS.filter((a) => a.tier === "premium")).toHaveLength(5);
    expect(AVATARS.filter((a) => a.tier === "stars")).toHaveLength(5);
  });
  it("does not allow premium characters to be selected for free", () => {
    expect(isFreeAvatar("free-5")).toBe(true);
    expect(isFreeAvatar("premium-1")).toBe(false);
    expect(isFreeAvatar("stars-1")).toBe(false);
    expect(isFreeAvatar("unknown")).toBe(false);
  });
});