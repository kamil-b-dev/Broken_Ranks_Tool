import { defaultSimpleOptions } from "./simple-profile/simpleProfileDefinitions";
import { ADVISOR_TIME_BUDGET_MS } from "./advisor/advisorConfiguration";

export const DEFAULT_OPTIMIZER_SETTINGS = {
    mode: "BUILD_FROM_SCRATCH",
    configurationMode: "ADVANCED",
    backpackOnly: false,
    reorganization: { task: "UPGRADE", allowUnequip: false },
    simpleProfile: "BARBARIAN",
    simpleOptions: defaultSimpleOptions("BARBARIAN"),
    simpleAspects: {},
    forceMaximizationByDrifBonus: false,
    generateVariants: false,
    maxVariantLossPercent: 5,
    advisorProfession: "AUTO",
    advisorPurchaseScope: "GOAL_ONLY",
    advisorGoal: "",
    advisorProtectedModifiers: {},
    advisorAllowedChanges: {
        stars: true,
        items: false,
        drifs: false,
        drifUpgrades: false,
    },
    advisorSearch: {
        strategy: "MINIMUM_CHANGE",
        targetMode: "MAXIMIZE",
        target: "",
        maxActions: 3,
        timeBudgetMs: ADVISOR_TIME_BUDGET_MS,
        limitBenefitToTarget: false,
    },
};
