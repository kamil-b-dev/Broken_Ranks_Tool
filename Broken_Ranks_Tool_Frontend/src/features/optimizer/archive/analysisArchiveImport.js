// Historical reports are display-only: do not validate them against today's catalogue
// or apply their equipment to the editor. Validate the structure used by the preview.
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const scalar = (value) =>
    value == null ||
    (typeof value === "string" && !Object.hasOwn(Object.prototype, value)) ||
    ["number", "boolean"].includes(typeof value);
const optional = (value, check) => value == null || check(value);
const fields = (row, keys) => object(row) && keys.every((key) => scalar(row[key]));
const rows = (value, keys) =>
    optional(value, (list) => Array.isArray(list) && list.every((row) => fields(row, keys)));
const strings = (value) =>
    optional(
        value,
        (list) => Array.isArray(list) && list.every((item) => typeof item === "string")
    );
const dictionary = (value, check) => object(value) && Object.values(value).every(check);
const statFields = ["statKey", "finalValue", "variantValue"];
const validVariant = (variant, advisory) =>
    fields(variant, [
        "bonusName",
        "main",
        "finalValue",
        "variantValue",
        "advisorGain",
        "gain",
        "totalLoss",
        "changeCount",
    ]) &&
    rows(variant.statChanges, statFields) &&
    rows(variant.changes, [
        "slotKey",
        "itemName",
        "fromModifier",
        "fromLevel",
        "toModifier",
        "toLevel",
    ]) &&
    // Non-advisor previews read changes whenever advisorActions are present.
    (advisory || !variant.advisorActions?.length || Array.isArray(variant.changes)) &&
    strings(variant.advisorActions) &&
    optional(
        variant.calculationResult,
        (result) => object(result) && optional(result.stats, (stats) => dictionary(stats, scalar))
    ) &&
    optional(variant.advisorCounts, (counts) => dictionary(counts, scalar));
const validReorganization = (report) =>
    object(report) &&
    Array.isArray(report.moves) &&
    rows(report.moves, ["name", "from", "to"]) &&
    Array.isArray(report.capacities) &&
    rows(report.capacities, ["slot", "before", "capacity", "after"]) &&
    rows(report.upgrades, ["name", "before", "targetName", "after", "destination"]) &&
    optional(report.upgrade, (row) =>
        fields(row, ["name", "before", "targetName", "after", "destination"])
    ) &&
    optional(report.itemNames, (names) => dictionary(names, scalar)) &&
    optional(report.reservationSummary, (row) =>
        fields(row, ["label", "freeSockets", "freeCapacity"])
    ) &&
    optional(
        report.sequence,
        (sequence) =>
            object(sequence) &&
            optional(
                sequence.operations,
                (operations) =>
                    rows(operations, [
                        "kind",
                        "name",
                        "size",
                        "level",
                        "targetName",
                        "targetLevel",
                    ]) &&
                    operations.every(
                        (op) =>
                            optional(op.from, (value) => typeof value === "string") &&
                            optional(op.to, (value) => typeof value === "string")
                    )
            )
    );

const validStatus = (status) =>
    fields(status, [
        "mode",
        "message",
        "outcome",
        "success",
        "executionTimeSeconds",
        "drifsPlaced",
        "totalPowerUsed",
    ]) &&
    optional(
        status.nextVariants,
        (variants) =>
            Array.isArray(variants) &&
            variants.length <= 6 &&
            variants.every((variant) => validVariant(variant, status.mode === "ADVISOR"))
    ) &&
    strings(status.warnings) &&
    rows(status.backpackDrifTargets, ["entryId", "slotLabel", "drifName", "size", "level"]) &&
    rows(status.goalResults, [
        "statKey",
        "bonusName",
        "calculatorValue",
        "priority",
        "placedCount",
        "minimumCount",
        "maximumCount",
        "targetLabel",
    ]) &&
    optional(status.itemsByDrifBonus, (groups) =>
        dictionary(groups, (items) => Array.isArray(items) && rows(items, ["itemName", "slotKey"]))
    ) &&
    optional(status.advisorReport, (report) =>
        fields(report, ["status", "stopReason", "proofComplete"])
    ) &&
    optional(status.searchReport, (report) => fields(report, ["stopReason", "proofComplete"])) &&
    optional(status.reorganizationReport, validReorganization) &&
    rows(status.reorganizationStatChanges, statFields);

export const validImportedAnalysis = (entry) =>
    object(entry) &&
    typeof entry.id === "string" &&
    entry.id.length > 0 &&
    entry.id.length <= 128 &&
    typeof entry.savedAt === "string" &&
    Number.isFinite(Date.parse(entry.savedAt)) &&
    object(entry.document) &&
    object(entry.document.input) &&
    object(entry.document.input.payload) &&
    object(entry.document.input.payload.build) &&
    dictionary(entry.document.input.payload.build.requestData?.slots, (slot) =>
        fields(slot, ["itemId", "itemStars"])
    ) &&
    optional(entry.document.input.optimization, object) &&
    validStatus(entry.document.status);
