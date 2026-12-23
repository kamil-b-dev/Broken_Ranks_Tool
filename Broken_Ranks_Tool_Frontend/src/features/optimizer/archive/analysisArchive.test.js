import { beforeEach, describe, expect, it } from "vitest";
import {
    readAnalysisArchive,
    importAnalysisArchive,
    exportAnalysisArchive,
    MAX_BYTES,
    saveAnalysis,
    recoverAnalysisArchive,
    ANALYSIS_ARCHIVE_KEY,
    MAX_SAVED_ANALYSES,
} from "./analysisArchiveStorage";
describe("analysis archive", () => {
    beforeEach(() => localStorage.clear());
    it("preserves the complete detached result and input across reloads", async () => {
        const document = {
            input: { payload: { build: {} } },
            status: { nextVariants: [{ setup: { slots: {} }, actions: ["A"] }] },
        };
        await saveAnalysis(document);
        document.status.nextVariants[0].actions.push("B");
        expect(readAnalysisArchive()[0].document.status.nextVariants[0].actions).toEqual(["A"]);
    });
    it("blocks writes over corrupt storage and retains its exact bytes", async () => {
        localStorage.setItem(ANALYSIS_ARCHIVE_KEY, "{broken");
        await expect(saveAnalysis({ input: {}, status: {} })).rejects.toThrow();
        expect(localStorage.getItem(ANALYSIS_ARCHIVE_KEY)).toBe("{broken");
    });
    it("saves and reloads the 100th analysis without overwriting data when the limit is reached", async () => {
        expect(MAX_SAVED_ANALYSES).toBe(100);
        const document = { input: {}, status: {} };
        const entries = Array.from({ length: MAX_SAVED_ANALYSES - 1 }, (_, index) => ({
            id: String(index),
            savedAt: "2026-11-16",
            document,
        }));
        localStorage.setItem(ANALYSIS_ARCHIVE_KEY, JSON.stringify({ version: 1, entries }));
        await expect(saveAnalysis(document)).resolves.toHaveLength(100);
        expect(readAnalysisArchive().slice(0, entries.length)).toEqual(entries);
        expect(readAnalysisArchive()).toHaveLength(100);
        const original = localStorage.getItem(ANALYSIS_ARCHIVE_KEY);
        await expect(saveAnalysis(document)).rejects.toThrow("mieści 100 wyników");
        expect(localStorage.getItem(ANALYSIS_ARCHIVE_KEY)).toBe(original);
        localStorage.setItem(
            ANALYSIS_ARCHIVE_KEY,
            JSON.stringify({
                version: 1,
                entries: [...readAnalysisArchive(), { ...entries[0], id: "extra" }],
            })
        );
        expect(() => readAnalysisArchive()).toThrow("uszkodzone");
    });
    it("recovers only after preserving the exact original bytes under a separate key", async () => {
        localStorage.setItem(ANALYSIS_ARCHIVE_KEY, "{original");
        await recoverAnalysisArchive();
        expect(readAnalysisArchive()).toEqual([]);
        const recovery = Object.keys(localStorage).find((key) =>
            key.startsWith(ANALYSIS_ARCHIVE_KEY + ".recovery.")
        );
        expect(localStorage.getItem(recovery)).toBe("{original");
    });
});

const historical = (id = "historic") => ({
    id,
    savedAt: "2026-11-16T00:00:00Z",
    document: {
        input: { payload: { build: { requestData: { slots: {} } } } },
        status: { mode: "ADVISOR", nextVariants: [{ bonusName: "Siła", statChanges: [] }] },
    },
});
const fileOf = (value) => ({
    size: JSON.stringify(value).length,
    text: async () => JSON.stringify(value),
});
describe("importing detached historical results", () => {
    beforeEach(() => localStorage.clear());
    it("round trips single historical records and the full archive without duplicates or overwrite", async () => {
        const original = historical();
        await expect(importAnalysisArchive(fileOf(original))).resolves.toEqual([original]);
        const backup = JSON.parse(exportAnalysisArchive());
        await expect(importAnalysisArchive(fileOf(backup))).resolves.toEqual([original]);
        const collision = { ...original, savedAt: "2026-11-17" };
        await expect(importAnalysisArchive(fileOf(collision))).resolves.toHaveLength(2);
        expect(readAnalysisArchive()[0]).toEqual(original);
        expect(readAnalysisArchive()[1].id).not.toBe(original.id);
        expect(readAnalysisArchive()[1].document).toEqual(collision.document);
        localStorage.clear();
        expect(await importAnalysisArchive(fileOf(backup))).toEqual([original]);
    });
    it("rejects malformed, oversized, duplicate or unrenderable records atomically", async () => {
        const original = historical();
        await importAnalysisArchive(fileOf(original));
        const raw = localStorage.getItem(ANALYSIS_ARCHIVE_KEY);
        const invalid = historical("bad");
        invalid.document.status.nextVariants[0].statChanges = "wrong";
        for (const value of [
            invalid,
            { version: 2, entries: [original] },
            { version: 1, entries: [original, original] },
            { version: 1, entries: [historical("new"), invalid] },
        ]) {
            await expect(importAnalysisArchive(fileOf(value))).rejects.toThrow();
            expect(localStorage.getItem(ANALYSIS_ARCHIVE_KEY)).toBe(raw);
        }
        await expect(
            importAnalysisArchive({
                size: MAX_BYTES * 4 + 1,
                text: () => {
                    throw Error("must not read");
                },
            })
        ).rejects.toThrow("zbyt duży");
        const huge = historical("huge");
        huge.document.status.message = "x".repeat(MAX_BYTES);
        await expect(importAnalysisArchive(fileOf(huge))).rejects.toThrow("4 MB");
        expect(localStorage.getItem(ANALYSIS_ARCHIVE_KEY)).toBe(raw);
    });
    it("refuses to write over full or damaged storage", async () => {
        const entries = Array.from({ length: 100 }, (_, index) => historical(String(index)));
        const raw = JSON.stringify({ version: 1, entries });
        localStorage.setItem(ANALYSIS_ARCHIVE_KEY, raw);
        await expect(importAnalysisArchive(fileOf(historical()))).rejects.toThrow("100 wyników");
        expect(localStorage.getItem(ANALYSIS_ARCHIVE_KEY)).toBe(raw);
        localStorage.setItem(ANALYSIS_ARCHIVE_KEY, "{broken");
        await expect(importAnalysisArchive(fileOf(historical()))).rejects.toThrow("uszkodzone");
        expect(localStorage.getItem(ANALYSIS_ARCHIVE_KEY)).toBe("{broken");
    });
});

it("accepts populated historical display structures and rejects invalid nested report fields", async () => {
    localStorage.clear();
    const record = historical("complete");
    Object.assign(record.document.status, {
        mode: "REORGANIZE",
        warnings: ["info"],
        backpackDrifTargets: [
            { entryId: "a", slotLabel: "helm", drifName: "Band", size: "SUBDRIF", level: 1 },
        ],
        goalResults: [{ statKey: "DAMAGE", bonusName: "damage", minimumCount: 1 }],
        itemsByDrifBonus: { 1: [{ itemName: "helmet", slotKey: "helmet" }] },
        advisorReport: { status: "BEST_FOUND", proofComplete: false },
        searchReport: { stopReason: "STATE_LIMIT" },
        reorganizationReport: {
            moves: [{ name: "Band", from: "Plecak", to: "Hełm" }],
            capacities: [{ slot: "helmet", before: 1, after: 2, capacity: 3 }],
            upgrades: [
                { name: "Band", before: 1, targetName: "Band", after: 2, destination: "helmet" },
            ],
            upgrade: { name: "Band" },
            itemNames: { helmet: "Hełm" },
            reservationSummary: { label: "Test", freeSockets: 1, freeCapacity: 1 },
            sequence: { operations: [{ kind: "MOVE", name: "Band", from: null, to: "helmet:0" }] },
        },
        reorganizationStatChanges: [{ statKey: "DAMAGE", finalValue: 1, variantValue: 2 }],
        nextVariants: [
            {
                bonusName: "damage",
                statChanges: [{ statKey: "DAMAGE", finalValue: 1, variantValue: 2 }],
                changes: [{ slotKey: "helmet", itemName: "Hełm" }],
                advisorActions: ["move"],
                calculationResult: { stats: { DAMAGE: 2 } },
                advisorCounts: { DAMAGE: 1 },
            },
        ],
    });
    record.document.input.optimization = { mode: "REORGANIZE" };
    expect(await importAnalysisArchive(fileOf(record))).toEqual([record]);
    for (const corrupt of [
        (v) => {
            v.reorganizationReport.moves = null;
        },
        (v) => {
            v.reorganizationReport.sequence.operations[0].to = 1;
        },
        (v) => {
            v.goalResults[0].statKey = "__proto__";
        },
        (v) => {
            v.itemsByDrifBonus[1] = "bad";
        },
        (v) => {
            v.nextVariants[0].calculationResult.stats.DAMAGE = {};
        },
    ]) {
        const changed = structuredClone(record);
        corrupt(changed.document.status);
        await expect(importAnalysisArchive(fileOf(changed))).rejects.toThrow("poprawnych wyników");
    }
});
