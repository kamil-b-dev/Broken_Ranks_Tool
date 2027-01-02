import { beforeEach, expect, it, vi } from "vitest";
import { PROGRESSION_PROGRESS_KEY } from "./progressionProgress";
import { createProgressionProgressStore } from "./progressionProgressStore";

const checkpoint = (completed) => ({
    version: 1,
    inputKey: "input",
    planKey: "a".repeat(64),
    playerLevel: 20,
    completed,
});

beforeEach(() => localStorage.clear());

it("keeps a newer checkpoint when two tabs save from the same snapshot", async () => {
    const first = createProgressionProgressStore();
    const second = createProgressionProgressStore();
    await Promise.all([first.refresh(), second.refresh()]);
    expect(
        await Promise.all([first.save(checkpoint([20])), second.save(checkpoint([30]))])
    ).toEqual(["saved", "conflict"]);
    expect(JSON.parse(localStorage.getItem(PROGRESSION_PROGRESS_KEY))).toEqual(checkpoint([20]));
    expect((await second.refresh()).progress).toEqual(checkpoint([20]));
    expect(await second.save(checkpoint([20, 30]))).toBe("saved");
    expect(await first.save(checkpoint([20, 40]))).toBe("conflict");
});

it("backs up an explicitly imported checkpoint without overwriting a newer tab", async () => {
    const store = createProgressionProgressStore();
    await store.refresh();
    await store.save(checkpoint([20]));
    const previous = localStorage.getItem(PROGRESSION_PROGRESS_KEY);
    expect(await store.save(checkpoint([30]), { preservePrevious: true })).toBe("saved");
    const backup = Object.keys(localStorage).find((key) =>
        key.startsWith(`${PROGRESSION_PROGRESS_KEY}.recovery.`)
    );
    expect(localStorage.getItem(backup)).toBe(previous);
    localStorage.setItem(PROGRESSION_PROGRESS_KEY, JSON.stringify(checkpoint([40])));
    expect(await store.save(checkpoint([50]), { preservePrevious: true })).toBe("conflict");
    expect(JSON.parse(localStorage.getItem(PROGRESSION_PROGRESS_KEY))).toEqual(checkpoint([40]));
});

it("does not replace the checkpoint if the recovery copy cannot be written", async () => {
    const store = createProgressionProgressStore();
    await store.refresh();
    await store.save(checkpoint([20]));
    const previous = localStorage.getItem(PROGRESSION_PROGRESS_KEY);
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("quota");
    });
    expect(await store.save(checkpoint([30]), { preservePrevious: true })).toBe("failed");
    spy.mockRestore();
    expect(localStorage.getItem(PROGRESSION_PROGRESS_KEY)).toBe(previous);
});
