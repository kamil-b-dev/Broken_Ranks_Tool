import { useId } from "react";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { OPTIMIZER_MODE_COPY } from "./optimizerModeCopy";
import OptimizerModeIcon from "./OptimizerModeIcon";
const MODES = [
    ["BUILD_FROM_SCRATCH", "Od zera"],
    ["ADVISOR", "Doradca"],
    ["REORGANIZE", "Reorganizacja"],
];

/** Keep the visible description separate from the button's accessible name.
 * The native button covers the entire option through the stretched hit target. */
const ModeChoice = ({
    className,
    label,
    description,
    onClick,
    current,
    pressed,
    disabled,
    marker,
}) => {
    const descriptionId = useId();
    return (
        <div className={className}>
            <button
                className="optimizer-mode-choice-button"
                type="button"
                disabled={disabled}
                aria-current={current ? "page" : undefined}
                aria-pressed={pressed}
                aria-describedby={descriptionId}
                onClick={onClick}
            >
                {marker && (
                    <span className="optimizer-choice-marker" aria-hidden="true">
                        {marker}
                    </span>
                )}
                <strong>{label}</strong>
            </button>
            <small id={descriptionId}>{description}</small>
        </div>
    );
};

/** Switches between the optimizer and advisor workspaces. */
export const OptimizerModeNavigation = ({ settings, onChange, disabled = false, onPick }) => {
    const { t } = useTranslation();
    return (
        <nav className="optimizer-mode-navigation" aria-label={t("Tryb optymalizatora")}>
            {MODES.map(([value, label]) => (
                <ModeChoice
                    key={value}
                    className="optimizer-mode-window"
                    current={settings.mode === value}
                    disabled={disabled}
                    marker={<OptimizerModeIcon mode={value} />}
                    label={t(label)}
                    description={t(OPTIMIZER_MODE_COPY[value])}
                    onClick={() => {
                        onChange({ ...settings, mode: value });
                        onPick?.(value);
                    }}
                />
            ))}
        </nav>
    );
};

const VariantsOptions = ({ settings, onChange, label }) => {
    const { t } = useTranslation();
    return (
        <>
            <label className="optimizer-settings-choice flex items-center gap-3 cursor-pointer select-none">
                <input
                    type="checkbox"
                    checked={settings.generateVariants}
                    onChange={(event) =>
                        onChange({ ...settings, generateVariants: event.target.checked })
                    }
                    className="h-4 w-4 accent-purple-700"
                />
                <span className="text-[11px] text-stone-400 leading-relaxed">{t(label)}</span>
            </label>
            <label
                className={`optimizer-settings-loss flex items-center gap-3 select-none ${settings.generateVariants ? "" : "cursor-not-allowed opacity-45"}`}
            >
                <span className="text-[11px] text-stone-400 leading-relaxed whitespace-nowrap">
                    {t("Maksymalna strata:")}
                </span>
                <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={settings.maxVariantLossPercent}
                    disabled={!settings.generateVariants}
                    onChange={(event) =>
                        onChange({
                            ...settings,
                            maxVariantLossPercent: Number(event.target.value),
                        })
                    }
                    aria-label={t(
                        "Maksymalna dopuszczalna strata wariantu w punktach procentowych"
                    )}
                    className="w-16 border border-purple-900/80 optimizer-accent-frame bg-black px-2 py-1 text-center text-xs text-stone-200 outline-hidden focus:border-purple-500 optimizer-accent-active disabled:cursor-not-allowed"
                />
                <span className="text-[11px] text-stone-400">{t("p.p.")}</span>
            </label>
        </>
    );
};

/** Shows only settings meaningful for the currently selected workspace. */
const OptimizerSettingsPanel = ({ settings, onChange, section = "all" }) => {
    const { t } = useTranslation();

    const advisory = settings.mode === "ADVISOR";
    const reorganize = settings.mode === "REORGANIZE";
    const showOptions = section !== "choice";
    if (reorganize || !showOptions) return null;
    return (
        <section className="optimizer-settings-strip" hidden={reorganize}>
            <h3 className={section === "options" ? "sr-only" : undefined}>{t("Ustawienia")}</h3>
            <div className="optimizer-settings-options">
                {advisory && showOptions && (
                    <label className="flex items-center gap-3 text-[11px] text-stone-400">
                        {t("Profil buildu")}
                        <select
                            className="border border-purple-900/80 optimizer-accent-frame bg-black px-2 py-1 text-stone-200"
                            value={settings.advisorProfession || "AUTO"}
                            onChange={(event) =>
                                onChange({ ...settings, advisorProfession: event.target.value })
                            }
                        >
                            <option value="AUTO">{t("Automatyczny")}</option>
                            <option value="MAGICAL">{t("Magiczny (Moc/Wiedza)")}</option>
                            <option value="PHYSICAL">{t("Fizyczny (Siła/Zręczność)")}</option>
                        </select>
                    </label>
                )}
                {showOptions && !advisory && (
                    <label className="optimizer-settings-choice flex items-center gap-3 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={
                                !settings.backpackOnly && settings.forceMaximizationByDrifBonus
                            }
                            disabled={Boolean(settings.backpackOnly)}
                            onChange={(event) =>
                                onChange({
                                    ...settings,
                                    forceMaximizationByDrifBonus: event.target.checked,
                                })
                            }
                            className="h-4 w-4 accent-purple-700"
                        />
                        <span className="text-[11px] text-stone-400 leading-relaxed">
                            {t("Wymuś maksymalizację według bonusów do drifów")}
                        </span>
                    </label>
                )}
                {showOptions && !advisory && (
                    <label className="optimizer-settings-choice flex items-center gap-3 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={Boolean(settings.backpackOnly)}
                            className="h-4 w-4 accent-purple-700"
                            onChange={(event) =>
                                onChange({
                                    ...settings,
                                    backpackOnly: event.target.checked,
                                    ...(event.target.checked
                                        ? {
                                              generateVariants: false,
                                              forceMaximizationByDrifBonus: false,
                                          }
                                        : {}),
                                })
                            }
                        />
                        <span className="text-[11px] text-stone-400 leading-relaxed">
                            {t("Wyłącznie zawartość plecaka")}
                        </span>
                    </label>
                )}
                {showOptions && !advisory && !settings.backpackOnly && (
                    <VariantsOptions
                        settings={settings}
                        onChange={onChange}
                        label={t(
                            advisory
                                ? "Pokaż alternatywne rekomendacje"
                                : "Obliczaj dodatkowe warianty"
                        )}
                    />
                )}
            </div>
        </section>
    );
};

export default OptimizerSettingsPanel;
