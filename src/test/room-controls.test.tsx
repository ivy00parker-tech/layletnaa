import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActiveRoom, type RoomState } from "@/components/lailatna-games";

const room: RoomState = {
  id: "test-room", title: "غرفة", startedAt: new Date(Date.now() - 16 * 60000).toISOString(),
  turnRole: "wife", heat: 1, card: "كارت", hint: null, hasHints: false,
  unlockAt: new Date(Date.now() - 1000).toISOString(), notice: null, updatedAt: new Date().toISOString(),
};
afterEach(cleanup);
describe("Room interactions", () => {
  it("sends a paid spice only once while its result is pending and allows calm independently", async () => {
    let resolve: (() => void) | undefined;
    const pending = new Promise<void>((done) => { resolve = done; });
    const onAct = vi.fn((spice: string) => spice === "swap" ? pending : Promise.resolve());
    render(<ActiveRoom room={room} role="wife" coins={10} busy={true} isAdmin={false} partnerName="آدم" onAct={onAct} onEnd={vi.fn()} />);
    const swap = screen.getByRole("button", { name: "تبديل الكارت · 1 🌙" });
    fireEvent.click(swap);
    fireEvent.click(swap);
    expect(onAct.mock.calls.filter(([spice]) => spice === "swap")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "تهدئة" }));
    expect(onAct).toHaveBeenCalledWith("calm");
    await act(async () => { resolve?.(); await pending; });
    fireEvent.click(swap);
    expect(onAct.mock.calls.filter(([spice]) => spice === "swap")).toHaveLength(2);
    await act(async () => { await pending; });
  });
  it("never sends a spice when the wallet cannot cover its cost", () => {
    const onAct = vi.fn();
    render(<ActiveRoom room={room} role="wife" coins={1} busy={false} isAdmin={false} partnerName="آدم" onAct={onAct} onEnd={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "كارت ناري · 2 🌙" }));
    expect(onAct).not.toHaveBeenCalled();
  });
  it("does not submit done before the server turn timer expires", () => {
    const onAct = vi.fn();
    render(<ActiveRoom room={{ ...room, unlockAt: new Date(Date.now() + 60000).toISOString() }} role="wife" coins={10} busy={false} isAdmin={false} partnerName="آدم" onAct={onAct} onEnd={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /انتظر/ }));
    expect(onAct).not.toHaveBeenCalled();
  });
});