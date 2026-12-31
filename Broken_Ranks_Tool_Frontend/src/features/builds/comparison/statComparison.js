import {
    DRIF_CATEGORY_ORDER,
    normalizeDrifCategoryKey,
    resolveDrifCategoryKey,
} from "../../../shared/domain/equipment/drifCategories";
import { toFiniteNumber } from "./comparisonValues";

// Compare the values shown in the table, not their capped effects.
// Resource-use reductions are better when their values are more negative.
const createComparisonRow = (key, builds, gameRules, group) => {
    const values = builds.map((build) => build.stats?.[key] ?? null);
    const negativeDirection =
        key === "MANA_USAGE_REDUCTION" ||
        key === "STAMINA_USAGE_REDUCTION" ||
        gameRules.drifMaxCaps?.[key] < 0;
    const isDrif = DRIF_CATEGORY_ORDER.includes(group);
    const scores = values.map((value, index) => {
        if (value == null) {
            const stats = builds[index].stats;
            // A missing drif in a calculated snapshot contributes zero.
            // A missing snapshot, however, cannot be compared.
            return isDrif && stats && Object.keys(stats).length && !Object.hasOwn(stats, key)
                ? 0
                : null;
        }
        const numeric = toFiniteNumber(value);
        return numeric == null ? null : negativeDirection ? -numeric : numeric;
    });
    const comparable = scores.filter((score) => score != null);
    const best = comparable.length ? Math.max(...comparable) : null;
    const worst = comparable.length ? Math.min(...comparable) : null;
    const indexesFor = (score) =>
        best === worst ? [] : scores.flatMap((value, index) => (value === score ? [index] : []));
    return {
        key,
        label: gameRules.bonusTranslations?.[key] || key,
        values,
        bestIndexes: indexesFor(best),
        worstIndexes: indexesFor(worst),
        differs: new Set(values.map((value) => String(value ?? ""))).size > 1,
    };
};

const resolveStatGroup = (key, builds, gameRules) => {
    const reportedDrifCategory = builds
        .map((build) => normalizeDrifCategoryKey(build.statSources?.drifCategories?.[key]))
        .find(Boolean);
    if (reportedDrifCategory) return reportedDrifCategory;

    const isReportedOrb = builds.some((build) =>
        (build.statSources?.orbBonusTypes || []).includes(key)
    );
    if (isReportedOrb) return "ORBS";

    return resolveDrifCategoryKey(key, gameRules.drifBonusCategories) || "CHARACTER";
};

/** Separates calculated values into character, orb, and drif comparison groups. */
export const createStatComparisonGroups = (builds, gameRules = {}) => {
    const groups = {
        character: [],
        orbs: [],
        drifs: Object.fromEntries(DRIF_CATEGORY_ORDER.map((category) => [category, []])),
    };
    const keys = new Set(builds.flatMap((build) => Object.keys(build.stats || {})));

    [...keys].forEach((key) => {
        if (/bonus drify|pojemność/i.test(key)) return;
        const group = resolveStatGroup(key, builds, gameRules);
        const row = createComparisonRow(key, builds, gameRules, group);
        if (group === "ORBS") groups.orbs.push(row);
        else if (DRIF_CATEGORY_ORDER.includes(group)) groups.drifs[group].push(row);
        else groups.character.push(row);
    });

    const sortRows = (rows) =>
        rows.sort((left, right) => left.label.localeCompare(right.label, "pl"));
    sortRows(groups.character);
    sortRows(groups.orbs);
    DRIF_CATEGORY_ORDER.forEach((category) => sortRows(groups.drifs[category]));
    return groups;
};
