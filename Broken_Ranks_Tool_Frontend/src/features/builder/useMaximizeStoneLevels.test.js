import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { maximizeEquipmentStoneLevels } from "../../shared/api/equipmentApi";
import { formatLevelWarnings, useMaximizeStoneLevels } from "./useMaximizeStoneLevels";

vi.mock("../../shared/api/equipmentApi", () => ({ maximizeEquipmentStoneLevels: vi.fn() }));

const slots = { helmet: { itemId: 9, itemStars: 1, drifIds: [1, 2], orbIds: [] } };
const data = {
    items: [{ id: 9, name: "Hełm" }],
    drifs: [
        { id: 1, name: "Band" },
        { id: 2, name: "Dur" },
    ],
};
const onSlotUpdate = vi.fn();
const onApplied = vi.fn();
const props = { slots, data, onSlotUpdate, onApplied };

describe("useMaximizeStoneLevels", () => {
    beforeEach(() => vi.resetAllMocks());

    it("formats server warnings without recalculating game rules", () => {
        expect(
            formatLevelWarnings(
                [
                    { slot: "helmet", insufficientCapacity: true },
                    { slot: "helmet", limited: [{ index: 1, level: 6, maximum: 21 }] },
                    { slot: "missing", insufficientCapacity: true },
                ],
                slots,
                data
            )
        ).toEqual([
            "Hełm: brak pojemności nawet na poziom 1 wszystkich drifów.",
            "Hełm: Dur (6/21).",
        ]);
    });

    it("does not overwrite edits made while the server is responding", async () => {
        let resolve;
        maximizeEquipmentStoneLevels.mockReturnValue(
            new Promise((done) => {
                resolve = done;
            })
        );
        const { result, rerender } = renderHook((p) => useMaximizeStoneLevels(p), {
            initialProps: props,
        });
        let pending;
        act(() => {
            pending = result.current.maximize("drifs");
        });
        rerender({ ...props, slots: { helmet: { ...slots.helmet, itemStars: 2 } } });
        await act(async () => {
            resolve({ updates: { helmet: { drifLevels: { 0: 21 } } } });
            await pending;
        });
        expect(onSlotUpdate).not.toHaveBeenCalled();
        expect(result.current.warnings).toEqual(["Ekwipunek zmienił się. Spróbuj ponownie."]);
    });

    it("reports a failed request and leaves equipment unchanged", async () => {
        maximizeEquipmentStoneLevels.mockRejectedValue(new Error("offline"));
        const { result } = renderHook(() => useMaximizeStoneLevels(props));
        await act(async () => result.current.maximize("orbs"));
        expect(result.current.warnings).toEqual([
            "Nie udało się zmaksymalizować poziomów. Spróbuj ponownie.",
        ]);
        expect(onSlotUpdate).not.toHaveBeenCalled();
    });

    it("cancels the previous request and ignores its late response", async () => {
        let resolve;
        maximizeEquipmentStoneLevels
            .mockReturnValueOnce(
                new Promise((done) => {
                    resolve = done;
                })
            )
            .mockResolvedValueOnce({ updates: { helmet: { orbLevels: [3] } }, warnings: [] });
        const { result, unmount } = renderHook(() => useMaximizeStoneLevels(props));
        let first;
        act(() => {
            first = result.current.maximize("orbs");
        });
        const signal = maximizeEquipmentStoneLevels.mock.calls[0][1].signal;
        await act(async () => result.current.maximize("orbs"));
        expect(signal.aborted).toBe(true);
        await act(async () => {
            resolve({ updates: { helmet: { drifLevels: { 0: 21 } } } });
            await first;
        });
        expect(onSlotUpdate).toHaveBeenCalledTimes(1);
        const [key, update] = onSlotUpdate.mock.calls[0];
        expect(key).toBe("helmet");
        expect(update(slots.helmet)).toEqual({ ...slots.helmet, orbLevels: [3] });
        unmount();
    });
    it("keeps simultaneous orb and drif patches independent", async () => {
        let resolveDrifs;
        let resolveOrbs;
        maximizeEquipmentStoneLevels
            .mockReturnValueOnce(
                new Promise((done) => {
                    resolveDrifs = done;
                })
            )
            .mockReturnValueOnce(
                new Promise((done) => {
                    resolveOrbs = done;
                })
            );
        const { result } = renderHook(() => useMaximizeStoneLevels(props));
        let drifs;
        let orbs;
        act(() => {
            drifs = result.current.maximize("drifs");
            orbs = result.current.maximize("orbs");
        });
        expect(maximizeEquipmentStoneLevels.mock.calls[0][1].signal.aborted).toBe(false);
        await act(async () => {
            resolveDrifs({ updates: { helmet: { drifLevels: { 0: 21 } } } });
            resolveOrbs({ updates: { helmet: { orbLevels: [3] } } });
            await Promise.all([drifs, orbs]);
        });
        const updated = onSlotUpdate.mock.calls.reduce(
            (slot, [, apply]) => apply(slot),
            slots.helmet
        );
        expect(updated).toMatchObject({ drifLevels: { 0: 21 }, orbLevels: [3] });
    });

    it("sends null rather than empty strings for unoccupied sockets", async () => {
        maximizeEquipmentStoneLevels.mockResolvedValue({ updates: {}, warnings: [] });
        const { result } = renderHook(() =>
            useMaximizeStoneLevels({
                ...props,
                slots: { helmet: { ...slots.helmet, drifIds: ["1", "", null] } },
            })
        );
        await act(async () => result.current.maximize("drifs"));
        expect(maximizeEquipmentStoneLevels.mock.calls[0][0].slots.helmet.drifIds).toEqual([
            "1",
            null,
            null,
        ]);
    });
});
