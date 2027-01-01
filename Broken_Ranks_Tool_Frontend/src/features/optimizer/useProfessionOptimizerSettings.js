import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { useProfession } from "../../shared/state/ProfessionContext";

/** Applies the shared profession to UI, saved optimizer settings and outgoing requests together. */
export const useProfessionOptimizerSettings = (stored, onChange) => {
    const shared = useProfession();
    const profession = shared?.resolvedProfession;
    const settings = useMemo(() => {
        if (!profession) return stored;
        return {
            ...stored,
            advisorProfession: ["FIRE_MAGE", "DRUID", "VOODOO"].includes(profession)
                ? "MAGICAL"
                : "PHYSICAL",
        };
    }, [stored, profession]);
    const current = useRef(settings);
    useLayoutEffect(() => {
        current.current = settings;
    }, [settings]);
    const change = useCallback(
        (update) => {
            const previous = current.current;
            const next = typeof update === "function" ? update(previous) : update;
            current.current = next;
            onChange(next);
        },
        [onChange]
    );
    return shared ? [settings, change] : [stored, onChange];
};
