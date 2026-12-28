import { clamp, normalizeSimpleAspects, normalizeSizeRanges } from "./optimizerConfigurationValues";
import {
    normalizeSimpleOptions,
    normalizeSimpleProfile,
} from "./simple-profile/simpleProfileDefinitions";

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
