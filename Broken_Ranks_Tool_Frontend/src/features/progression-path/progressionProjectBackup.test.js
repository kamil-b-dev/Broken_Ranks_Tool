import { describe, expect, it } from "vitest";
import { createBuildPayload } from "../builds/buildPayload";
import { newProject, stageFromPayload, projectPayload } from "./progressionProject";
import { progressionInputKey, PROGRESSION_PROGRESS_KEY } from "./progressionProgress";
import {
    parseProjectBackup,
    persistImportedProgress,
    projectBackupPayload,
} from "./progressionProjectBackup";

const data = { items: [], drifs: [], orbs: [] };
const build = createBuildPayload({
    requestData: { slots: {}, characterStats: {} },
    characterConfig: { level: 140, spentPoints: {} },
    lockedSlots: [],
    lockedDrifs: {},
    backpack: [],
});
const project = { ...newProject(), target: stageFromPayload(build, data) };
const progress = {
    version: 1,
    inputKey: progressionInputKey(project),
    planKey: "a".repeat(64),
    playerLevel: 42,
    completed: [20],
    prepared: ["task:1"],
};
function memoryStorage(initial, fail = false) {
    const values = new Map(initial);
    return {
        values,
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => {
            if (fail && key === PROGRESSION_PROGRESS_KEY) throw new Error("quota");
            values.set(key, value);
        },
    };
}
describe("project checkpoint export and import", () => {
    it("round trips a matching progress and accepts existing v3 files", () => {
        const restored = parseProjectBackup(
            JSON.parse(JSON.stringify(projectBackupPayload(project, progress))),
            data
        );
        expect(restored.progress).toEqual(progress);
        expect(parseProjectBackup(projectPayload(project), data).progress).toBeNull();
    });
    it("omits unrelated local progress and rejects invalid import metadata", () => {
        expect(
            projectBackupPayload(project, { ...progress, inputKey: "other" })
        ).not.toHaveProperty("progress");
        expect(() =>
            parseProjectBackup(
                { ...projectPayload(project), progress: { ...progress, inputKey: "other" } },
                data
            )
        ).toThrow();
        expect(() =>
            parseProjectBackup(
                { ...projectPayload(project), progress: { ...progress, completed: [20, 20] } },
                data
            )
        ).toThrow();
        expect(() =>
            parseProjectBackup(
                { ...projectPayload(project), progress: { ...progress, planKey: "bad" } },
                data
            )
        ).toThrow();
    });
    it("rejects a non-string plan key, including a one-element array", () => {
        expect(() =>
            parseProjectBackup(
                {
                    ...projectPayload(project),
                    progress: { ...progress, planKey: [progress.planKey] },
                },
                data
            )
        ).toThrow();
    });
    it("preserves previous bytes before explicitly saving imported data", () => {
        const old = JSON.stringify({ ...progress, playerLevel: 9 });
        const storage = memoryStorage([[PROGRESSION_PROGRESS_KEY, old]]);
        expect(persistImportedProgress(progress, storage)).toBe(true);
        expect(JSON.parse(storage.getItem(PROGRESSION_PROGRESS_KEY))).toEqual(progress);
        expect(
            [...storage.values].some(
                ([key, value]) =>
                    key.startsWith(PROGRESSION_PROGRESS_KEY + ".recovery.") && value === old
            )
        ).toBe(true);
    });
    it("leaves previous checkpoint intact on failed replacement", () => {
        const old = JSON.stringify({ ...progress, playerLevel: 9 });
        const storage = memoryStorage([[PROGRESSION_PROGRESS_KEY, old]], true);
        expect(persistImportedProgress(progress, storage)).toBe(false);
        expect(storage.getItem(PROGRESSION_PROGRESS_KEY)).toBe(old);
    });
});

it("downloads a JSON backup with the planner checkpoint", async () => {
    const { downloadProjectBackup } = await import("./progressionProjectBackup");
    const { vi } = await import("vitest");
    let captured;
    const create = vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
        captured = blob;
        return "blob:test";
    });
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.useFakeTimers();
    try {
        downloadProjectBackup(project, progress);
        expect(click).toHaveBeenCalledOnce();
        expect(captured.type).toBe("application/json");
        vi.runAllTimers();
        expect(revoke).toHaveBeenCalledWith("blob:test");
    } finally {
        vi.useRealTimers();
        create.mockRestore();
        revoke.mockRestore();
        click.mockRestore();
    }
});
