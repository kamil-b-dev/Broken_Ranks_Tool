import { describe, expect, it } from "vitest";
import { createBuildPayload } from "../builds/buildPayload";
import {
    parseProject,
    newProject,
    stageFromPayload,
    projectPayload,
    planningRequest,
    stageBuildPayload,
    writeProjectDraft,
    PROJECT_STORAGE_KEY,
} from "./progressionProject";

const data = { items: [], orbs: [], drifs: [] };
const payload = createBuildPayload({
    requestData: { slots: {}, characterStats: {} },
    characterConfig: null,
    lockedSlots: [],
    lockedDrifs: {},
    backpack: [],
});
const project = () => ({
    ...newProject(),
    target: stageFromPayload(payload, data, "target", "Cel"),
});

describe("project draft recovery", () => {
    it("keeps earlier recovery copies and reuses an identical one", () => {
        const values = new Map([
            [PROJECT_STORAGE_KEY, "{broken"],
            [`${PROJECT_STORAGE_KEY}.recovery`, "older draft"],
        ]);
        const storage = {
            getItem: (key) => values.get(key) ?? null,
            setItem: (key, value) => values.set(key, value),
        };
        writeProjectDraft(newProject(), true, storage);
        expect(values.get(`${PROJECT_STORAGE_KEY}.recovery`)).toBe("older draft");
        expect(values.get(`${PROJECT_STORAGE_KEY}.recovery.1`)).toBe("{broken");
        expect(JSON.parse(values.get(PROJECT_STORAGE_KEY)).version).toBe(3);
        values.set(PROJECT_STORAGE_KEY, "{broken");
        writeProjectDraft(newProject(), true, storage);
        expect(values.has(`${PROJECT_STORAGE_KEY}.recovery.2`)).toBe(false);
    });

    it("never overwrites the original if creating a recovery copy fails", () => {
        const values = new Map([[PROJECT_STORAGE_KEY, "{broken"]]);
        const storage = {
            getItem: (key) => values.get(key) ?? null,
            setItem: () => {
                throw new Error("Quota exceeded");
            },
        };
        expect(() => writeProjectDraft(newProject(), true, storage)).toThrow("Quota exceeded");
        expect(values.get(PROJECT_STORAGE_KEY)).toBe("{broken");
    });

    it("does not create recovery copies during ordinary saves", () => {
        const values = new Map([[PROJECT_STORAGE_KEY, "previous valid draft"]]);
        const storage = {
            getItem: (key) => values.get(key) ?? null,
            setItem: (key, value) => values.set(key, value),
        };
        writeProjectDraft(newProject(), false, storage);
        expect(values.size).toBe(1);
        expect(JSON.parse(values.get(PROJECT_STORAGE_KEY)).version).toBe(3);
    });
});

describe("target progression project", () => {
    it("round trips detached target inputs without restoring old reports", () => {
        const original = project();
        const saved = projectPayload(original);
        original.target = null;
        const loaded = parseProject({ ...saved, report: { outcome: "VALID_PATH" } }, data);
        expect(loaded.target.name).toBe("Cel");
        expect(loaded.report).toBeUndefined();
        expect(saved.version).toBe(3);
        expect(planningRequest(loaded, data)).toEqual({
            characterClass: "ARCHER",
            targetLevel: 140,
            targetEquipment: { slots: {}, characterStats: {} },
            resSlots: [],
            balanceStats: false,
            minItemLevelGap: 0,
        });
    });
    it("preserves the balancing option and defaults older projects to the original planner", () => {
        const input = project();
        input.balanceStats = true;
        const saved = projectPayload(input);
        const loaded = parseProject(saved, data);
        expect(loaded.balanceStats).toBe(true);
        expect(planningRequest(loaded, data).balanceStats).toBe(true);
        delete saved.project.balanceStats;
        expect(parseProject(saved, data).balanceStats).toBe(false);
        saved.project.balanceStats = "true";
        expect(() => parseProject(saved, data)).toThrow(/statystyk/);
    });
    it("round trips the item interval and rejects values outside its range", () => {
        const input = project();
        input.minItemLevelGap = 20;
        const saved = projectPayload(input);
        const loaded = parseProject(saved, data);
        expect(loaded.minItemLevelGap).toBe(20);
        expect(planningRequest(loaded, data).minItemLevelGap).toBe(20);
        delete saved.project.minItemLevelGap;
        expect(parseProject(saved, data).minItemLevelGap).toBe(0);
        for (const minItemLevelGap of [-1, 141, 2.5, "20", true]) {
            saved.project.minItemLevelGap = minItemLevelGap;
            expect(() => parseProject(saved, data)).toThrow(/Odstęp wymian/);
        }
    });
    it("rejects unknown versions, invalid reservations, and missing or contradictory target levels", () => {
        const saved = projectPayload(project());
        expect(() => parseProject({ ...saved, version: 99 }, data)).toThrow();
        for (const resSlots of [["weapon"], ["ring1", "ring1"]])
            expect(() =>
                parseProject({ ...saved, project: { ...saved.project, resSlots } }, data)
            ).toThrow();
        expect(() => planningRequest(newProject(), data)).toThrow(/docelowy/);
        saved.project.target.payload.build.characterConfig = { level: 140, spentPoints: {} };
        saved.project.target.characterLevel = 1;
        expect(() => parseProject(saved, data)).toThrow(/Poziom celu/);
    });
    it("reserves jewelry in the request while preserving the target snapshot", () => {
        const input = project();
        input.resSlots = ["ring1"];
        const request = planningRequest(input, data);
        expect(request.targetEquipment.slots.ring1.itemId).toBeNull();
        expect(request.targetEquipment.slots.ring1.orbIds).toEqual([]);
        expect(input.target.payload.build.requestData.slots.ring1).toBeUndefined();
    });
    it("migrates the last checkpoint of a legacy project explicitly and drops the old manual assumptions", () => {
        const loaded = parseProject(
            {
                format: projectPayload(project()).format,
                version: 1,
                project: {
                    characterClass: "DRUID",
                    stages: [
                        stageFromPayload(payload, data, "a", "Start"),
                        stageFromPayload(payload, data, "b", "Stary cel"),
                    ],
                    allowAcquisition: false,
                },
            },
            data
        );
        expect(loaded.target.name).toBe("Stary cel");
        expect(loaded.legacyMigration).toBe(true);
        expect(loaded.stages).toBeUndefined();
        expect(projectPayload(loaded).project.legacyMigration).toBeUndefined();
    });
    it("exports the actual generated character allocation with no target backpack or stale config", () => {
        const result = stageBuildPayload({
            stage: { characterLevel: 20, equipment: { slots: {}, characterStats: { Siła: 25 } } },
        });
        expect(result.build.requestData.characterStats).toEqual({ Siła: 25 });
        expect(result.build.characterConfig).toBeNull();
        expect(result.build.backpack).toEqual([]);
    });
});
