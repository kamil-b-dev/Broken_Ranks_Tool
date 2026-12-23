import {
    migrateLegacySimple,
    normalizeLegacySimple,
    SIMPLE_MIGRATION_NOTICE,
    SIMPLE_MIGRATION_RETAINED_NOTICE,
} from "./simple-profile/migrateSimpleConfiguration";
import { normalizeReorganization } from "./reorganization/reorganizationConfiguration";
import {
    createBonusOption,
    OPTIMIZER_CONFIG_FORMAT,
    OPTIMIZER_CONFIG_VERSION,
    sortBonusesByCategory,
} from "./optimizerDomain";
import {
    DEFAULT_ADVISOR_CHANGES,
    DEFAULT_ADVISOR_SEARCH,
    normalizeAdvisorTimeBudget,
    normalizeAdvisorPurchaseScope,
    normalizeAdvisorExclusions,
} from "./advisor/advisorConfiguration";
import {
    DEFAULT_SIMPLE_ASPECTS,
    normalizeSimpleOptions,
    normalizeSimpleProfile,
    SIMPLE_ASPECTS,
    SIMPLE_IMPORTANCE,
} from "./simple-profile/simpleProfileDefinitions";

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const DRIF_SIZES = ["SUBDRIF", "BIDRIF", "MAGNIDRIF", "ARCYDRIF"];
const SIMPLE_ASPECT_VALUES = new Set(SIMPLE_ASPECTS.map(({ key }) => key));
const SIMPLE_IMPORTANCE_VALUES = new Set(SIMPLE_IMPORTANCE.map(({ value }) => value));

const normalizeSimpleAspects = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return { ...DEFAULT_SIMPLE_ASPECTS };
    }
    const normalized = Object.fromEntries(
        Object.entries(value).filter(
            ([aspect, importance]) =>
                SIMPLE_ASPECT_VALUES.has(aspect) && SIMPLE_IMPORTANCE_VALUES.has(importance)
        )
    );
    return Object.keys(normalized).length > 0 ? normalized : { ...DEFAULT_SIMPLE_ASPECTS };
};

const normalizeSizeRanges = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
        DRIF_SIZES.flatMap((size) => {
            const range = value[size];
            if (!range || typeof range !== "object") return [];
            const min = clamp(Math.trunc(Number(range.min)) || 0, 0, 12);
            const max = clamp(Math.trunc(Number(range.max)) || 0, min, 12);
            return [[size, { min, max }]];
        })
    );
};

const normalizeProtectedModifiers = (value, knownBonuses) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return Object.fromEntries(
        Object.entries(value).flatMap(([key, rule]) => {
            if (!knownBonuses.has(key)) return [];
            if (
                typeof rule !== "boolean" &&
                (!rule || typeof rule !== "object" || Array.isArray(rule))
            )
                return [];
            const enabled = typeof rule === "boolean" ? rule : rule.enabled !== false;
            const parsedLoss =
                typeof rule === "boolean" ? 0 : Number(String(rule.loss ?? 0).replace(",", "."));
            const loss = Number.isFinite(parsedLoss) && parsedLoss >= 0 ? parsedLoss : 0;
            return [[key, { enabled, loss }]];
        })
    );
};

/** Creates the stable, versioned optimizer configuration saved by the browser. */
export const createOptimizerConfigPayload = (priorities, settings, exportedAt = new Date()) => ({
    format: OPTIMIZER_CONFIG_FORMAT,
    version: OPTIMIZER_CONFIG_VERSION,
    exportedAt: exportedAt.toISOString(),
    settings: {
        mode: settings?.mode || "BUILD_FROM_SCRATCH",
        configurationMode: "ADVANCED",
        ...(settings?.legacySimple
            ? { legacySimple: normalizeLegacySimple(settings.legacySimple) }
            : {}),
        backpackOnly: Boolean(settings?.backpackOnly),
        reorganization: normalizeReorganization(settings?.reorganization),
        simpleProfile: normalizeSimpleProfile(settings?.simpleProfile),
        simpleOptions: normalizeSimpleOptions(
            settings?.simpleOptions,
            normalizeSimpleProfile(settings?.simpleProfile)
        ),
        simpleAspects: normalizeSimpleAspects(settings?.simpleAspects),
        advisorProfession: settings?.advisorProfession || "AUTO",
        advisorPurchaseScope: normalizeAdvisorPurchaseScope(settings?.advisorPurchaseScope),
        advisorExclusions: normalizeAdvisorExclusions(settings?.advisorExclusions),
        advisorGoal: settings?.advisorGoal || "",
        advisorProtectedModifiers: settings?.advisorProtectedModifiers || {},
        advisorAllowedChanges: { ...DEFAULT_ADVISOR_CHANGES, ...settings?.advisorAllowedChanges },
        advisorSearch: { ...DEFAULT_ADVISOR_SEARCH, ...settings?.advisorSearch },
        forceMaximizationByDrifBonus: Boolean(settings?.forceMaximizationByDrifBonus),
        generateVariants: Boolean(settings?.generateVariants),
        maxVariantLossPercent: clamp(Number(settings?.maxVariantLossPercent) || 0, 0, 100),
    },
    priorities: priorities.map(
        ({
            key,
            weight,
            min,
            max,
            forceCap,
            forcePercentage,
            forcedPercentage,
            maximize,
            sizeRanges,
        }) => ({
            key,
            weight: Number(weight),
            min: Number(min),
            max: Number(max),
            forceCap: Boolean(forceCap),
            forcePercentage: Boolean(forcePercentage),
            forcedPercentage: forcePercentage
                ? forcedPercentage === "" || forcedPercentage == null
                    ? ""
                    : Number(forcedPercentage)
                : null,
            maximize: Boolean(maximize),
            sizeRanges: normalizeSizeRanges(sizeRanges),
        })
    ),
});

/** Validates and normalizes an imported optimizer configuration against current game rules. */
export const parseOptimizerConfigPayload = (payload, gameRules = {}) => {
    if (
        payload?.format !== OPTIMIZER_CONFIG_FORMAT ||
        payload?.version !== OPTIMIZER_CONFIG_VERSION ||
        !Array.isArray(payload.priorities)
    ) {
        throw new Error("Nieobsługiwany format lub wersja pliku konfiguracji.");
    }

    const knownBonuses = new Map(
        Object.entries(gameRules.bonusTranslations || {})
            .filter(([key]) => gameRules.drifBasePowers?.[key] !== undefined)
            .map((entry) => {
                const bonus = createBonusOption(entry, gameRules.drifBonusCategories);
                return [bonus.key, bonus];
            })
    );
    const isLegacy = payload.settings?.configurationMode === "SIMPLE";
    const legacySimple = normalizeLegacySimple(
        isLegacy ? payload.settings : payload.settings?.legacySimple
    );
    const convert =
        isLegacy && ["BUILD_FROM_SCRATCH", undefined, null].includes(payload.settings?.mode);
    // Previous SIMPLE selections and editable advanced priorities were stored side by side.
    // Never discard those authored priorities to substitute generated ones.
    const retainOwnGoals = payload.priorities.length > 0;
    const sourcePriorities =
        convert && !retainOwnGoals ? migrateLegacySimple(legacySimple) : payload.priorities;
    const usedKeys = new Set();
    const priorities = sourcePriorities.flatMap((entry) => {
        if (!entry || typeof entry.key !== "string" || usedKeys.has(entry.key)) return [];
        const bonus = knownBonuses.get(entry.key);
        if (!bonus) return [];
        usedKeys.add(entry.key);

        const parsedWeight = Number(entry.weight);
        const parsedMin = Number(entry.min);
        const parsedMax = Number(entry.max);
        const min = clamp(Number.isFinite(parsedMin) ? Math.trunc(parsedMin) : 0, 0, 12);
        const max = clamp(Number.isFinite(parsedMax) ? Math.trunc(parsedMax) : 12, min, 12);
        const parsedForcedPercentage = Number(entry.forcedPercentage);
        const emptyPercentage = entry.forcedPercentage === "" || entry.forcedPercentage == null;
        const forcePercentage =
            !entry.forceCap &&
            Boolean(entry.forcePercentage) &&
            (emptyPercentage ||
                (Number.isFinite(parsedForcedPercentage) && parsedForcedPercentage >= 0));

        return [
            {
                ...bonus,
                weight: clamp(Number.isFinite(parsedWeight) ? Math.trunc(parsedWeight) : 15, 1, 30),
                min,
                max,
                forceCap: Boolean(entry.forceCap),
                forcePercentage,
                forcedPercentage: forcePercentage && !emptyPercentage ? parsedForcedPercentage : "",
                maximize:
                    !entry.forceCap &&
                    !forcePercentage &&
                    Boolean(entry.maximize ?? entry.critical),
                sizeRanges: normalizeSizeRanges(entry.sizeRanges),
            },
        ];
    });

    if (priorities.length === 0 && payload.priorities.length > 0) {
        throw new Error("Plik nie zawiera bonusów dostępnych w aktualnej wersji danych gry.");
    }

    const importedMaxLoss = Number(payload.settings?.maxVariantLossPercent);
    const knownModes = new Set(["BUILD_FROM_SCRATCH", "ADVISOR", "REORGANIZE"]);
    return {
        priorities,
        availableBonuses: sortBonusesByCategory(
            [...knownBonuses.entries()]
                .filter(([key]) => !usedKeys.has(key))
                .map(([, bonus]) => bonus)
        ),
        maxVariantLossPercent: Number.isFinite(importedMaxLoss)
            ? clamp(Math.trunc(importedMaxLoss), 0, 100)
            : null,
        mode: knownModes.has(payload.settings?.mode) ? payload.settings.mode : null,
        configurationMode: "ADVANCED",
        legacySimple,
        migrationNotice: convert
            ? retainOwnGoals
                ? SIMPLE_MIGRATION_RETAINED_NOTICE
                : SIMPLE_MIGRATION_NOTICE
            : null,
        simpleProfile: normalizeSimpleProfile(payload.settings?.simpleProfile),
        backpackOnly: !convert && payload.settings?.backpackOnly === true,
        reorganization:
            payload.settings?.reorganization || payload.settings?.mode === "REORGANIZE"
                ? {
                      ...normalizeReorganization(payload.settings?.reorganization),
                      protectedModifiers:
                          normalizeProtectedModifiers(
                              payload.settings?.reorganization?.protectedModifiers,
                              knownBonuses
                          ) || {},
                  }
                : null,
        simpleOptions: normalizeSimpleOptions(
            payload.settings?.simpleOptions,
            normalizeSimpleProfile(payload.settings?.simpleProfile)
        ),
        simpleAspects: normalizeSimpleAspects(payload.settings?.simpleAspects),
        advisorPurchaseScope: normalizeAdvisorPurchaseScope(payload.settings?.advisorPurchaseScope),
        advisorExclusions: normalizeAdvisorExclusions(payload.settings?.advisorExclusions),
        advisorProfession: ["AUTO", "MAGICAL", "PHYSICAL"].includes(
            payload.settings?.advisorProfession
        )
            ? payload.settings.advisorProfession
            : "AUTO",
        advisorGoal:
            typeof payload.settings?.advisorGoal === "string" ? payload.settings.advisorGoal : null,
        forceMaximizationByDrifBonus: convert
            ? false
            : typeof payload.settings?.forceMaximizationByDrifBonus === "boolean"
              ? payload.settings.forceMaximizationByDrifBonus
              : null,
        generateVariants: convert
            ? false
            : typeof payload.settings?.generateVariants === "boolean"
              ? payload.settings.generateVariants
              : null,
        advisorSearch: payload.settings?.advisorSearch
            ? {
                  targetMode: ["MAXIMIZE", "VALUE", "GAIN"].includes(
                      payload.settings.advisorSearch.targetMode
                  )
                      ? payload.settings.advisorSearch.targetMode
                      : "MAXIMIZE",
                  strategy: ["MINIMUM_CHANGE", "BEST_RESULT"].includes(
                      payload.settings.advisorSearch.strategy
                  )
                      ? payload.settings.advisorSearch.strategy
                      : "MINIMUM_CHANGE",
                  target:
                      Number.isFinite(Number(payload.settings.advisorSearch.target)) &&
                      Number(payload.settings.advisorSearch.target) >= 0
                          ? payload.settings.advisorSearch.target
                          : "",
                  maxActions: clamp(
                      Math.trunc(Number(payload.settings.advisorSearch.maxActions)) || 3,
                      1,
                      10
                  ),
                  timeBudgetMs: normalizeAdvisorTimeBudget(
                      payload.settings.advisorSearch.timeBudgetMs
                  ),
                  limitBenefitToTarget:
                      payload.settings.advisorSearch.limitBenefitToTarget === true,
              }
            : null,
        advisorProtectedModifiers: normalizeProtectedModifiers(
            payload.settings?.advisorProtectedModifiers,
            knownBonuses
        ),
        advisorAllowedChanges:
            payload.settings?.advisorAllowedChanges &&
            typeof payload.settings.advisorAllowedChanges === "object"
                ? {
                      stars: payload.settings.advisorAllowedChanges.stars !== false,
                      items: payload.settings.advisorAllowedChanges.items === true,
                      drifs: payload.settings.advisorAllowedChanges.drifs === true,
                      drifUpgrades: payload.settings.advisorAllowedChanges.drifUpgrades === true,
                  }
                : null,
    };
};

/** Merges a validated optimizer import or browser draft into editable settings. */
export const mergeOptimizerSettings = (previous, imported) => ({
    ...previous,
    backpackOnly: Boolean(imported.backpackOnly),
    ...(imported.reorganization ? { reorganization: imported.reorganization } : {}),
    advisorProfession: imported.advisorProfession,
    advisorPurchaseScope: imported.advisorPurchaseScope,
    advisorExclusions: imported.advisorExclusions,
    ...(imported.advisorGoal !== null ? { advisorGoal: imported.advisorGoal } : {}),
    ...(imported.advisorSearch !== null ? { advisorSearch: imported.advisorSearch } : {}),
    ...(imported.advisorProtectedModifiers !== null
        ? { advisorProtectedModifiers: imported.advisorProtectedModifiers }
        : {}),
    ...(imported.advisorAllowedChanges !== null
        ? { advisorAllowedChanges: imported.advisorAllowedChanges }
        : {}),
    ...(imported.maxVariantLossPercent !== null
        ? { maxVariantLossPercent: imported.maxVariantLossPercent }
        : {}),
    ...(imported.forceMaximizationByDrifBonus !== null
        ? { forceMaximizationByDrifBonus: imported.forceMaximizationByDrifBonus }
        : {}),
    ...(imported.generateVariants !== null ? { generateVariants: imported.generateVariants } : {}),
    ...(imported.mode !== null ? { mode: imported.mode } : {}),
    configurationMode: "ADVANCED",
    legacySimple: imported.legacySimple || null,
    ...(imported.simpleProfile ? { simpleProfile: imported.simpleProfile } : {}),
    ...(imported.simpleOptions ? { simpleOptions: imported.simpleOptions } : {}),
    ...(imported.simpleAspects ? { simpleAspects: imported.simpleAspects } : {}),
});

export const findInvalidPercentageTarget = (priorities) =>
    priorities.find(
        (bonus) =>
            bonus.forcePercentage &&
            (bonus.forcedPercentage === "" ||
                !Number.isFinite(Number(bonus.forcedPercentage)) ||
                Number(bonus.forcedPercentage) < 0)
    );

export const findInvalidSizeConstraint = (priorities) =>
    priorities.find((bonus) => {
        const configuredRanges = Object.values(bonus.sizeRanges || {});
        const malformed = configuredRanges.some((range) => {
            if (!range || typeof range !== "object") return true;
            const min = Number(range.min);
            const max = Number(range.max);
            return (
                range.min === "" ||
                range.max === "" ||
                !Number.isFinite(min) ||
                !Number.isFinite(max) ||
                min < 0 ||
                max > 12 ||
                min > max
            );
        });
        if (malformed) return true;
        const ranges = Object.values(normalizeSizeRanges(bonus.sizeRanges));
        if (ranges.length === 0) return false;
        const totalMax = Number(bonus.max);
        const sizeMin = ranges.reduce((sum, range) => sum + range.min, 0);
        // The backend checks maximum sums against catalog data, including preserved built-ins.
        return sizeMin > totalMax;
    });

/** Converts editable priority values into the backend optimization contract. */
export const buildOptimizationConfig = (priorities, settings = {}) => {
    const reorganize = settings.mode === "REORGANIZE";
    const simple = !reorganize && settings.configurationMode === "SIMPLE";
    const config = {
        mode: settings.mode || "BUILD_FROM_SCRATCH",
        configurationMode: simple ? "SIMPLE" : "ADVANCED",
        ...(!simple && !reorganize && settings.backpackOnly ? { backpackOnly: true } : {}),
        priorities: {},
        targetQuantities: {},
        forceCapBonuses: [],
        forcedPercentageTargets: {},
        maximizeBonuses: [],
        drifSizeQuantities: {},
        forceMaximizationByDrifBonus:
            !simple &&
            !reorganize &&
            !settings.backpackOnly &&
            Boolean(settings.forceMaximizationByDrifBonus),
        generateVariants:
            !simple && !reorganize && !settings.backpackOnly && Boolean(settings.generateVariants),
        maxVariantLossPercent: clamp(Number(settings.maxVariantLossPercent) || 0, 0, 100),
        ...(simple
            ? {
                  simpleProfile: normalizeSimpleProfile(settings.simpleProfile),
                  simpleOptions: normalizeSimpleOptions(
                      settings.simpleOptions,
                      normalizeSimpleProfile(settings.simpleProfile)
                  ),
                  simpleAspects: normalizeSimpleAspects(settings.simpleAspects),
              }
            : {}),
    };

    if (simple) return config;

    priorities.forEach((bonus) => {
        config.priorities[bonus.key] = Number.parseInt(bonus.weight, 10);
        const parsedMin = Number.parseInt(bonus.min, 10);
        const parsedMax = Number.parseInt(bonus.max, 10);
        const min = clamp(Number.isNaN(parsedMin) ? 0 : parsedMin, 0, 12);
        const max = clamp(Number.isNaN(parsedMax) ? 12 : parsedMax, min, 12);
        config.targetQuantities[bonus.key] = { min, max };

        if (bonus.forceCap) config.forceCapBonuses.push(bonus.key);
        const forcedPercentage = Number(bonus.forcedPercentage);
        if (
            !simple &&
            !bonus.forceCap &&
            bonus.forcePercentage &&
            Number.isFinite(forcedPercentage) &&
            forcedPercentage >= 0
        ) {
            config.forcedPercentageTargets[bonus.key] = forcedPercentage;
        }
        if (!simple && bonus.maximize && !bonus.forcePercentage && !bonus.forceCap)
            config.maximizeBonuses.push(bonus.key);
        if (!simple && Object.keys(bonus.sizeRanges || {}).length > 0) {
            config.drifSizeQuantities[bonus.key] = normalizeSizeRanges(bonus.sizeRanges);
        }
    });

    return config;
};
