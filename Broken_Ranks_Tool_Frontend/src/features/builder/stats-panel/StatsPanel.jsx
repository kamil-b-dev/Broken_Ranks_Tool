import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useModifierNames } from "../../../shared/state/ModifierNamesContext";
import "./stats-panel.css";
import { memo, useMemo, useState } from "react";
import { buildStatColumns } from "./statsPanelDomain";
import StatSummaryColumn from "./StatSummaryColumn";
import TabList from "../../../shared/ui/TabList";
import crest from "../../../assets/ui/stats-crest.webp";
import { useStatExplanation } from "./useStatExplanation";
import StatExplanationDialog from "./StatExplanationDialog";

/** Displays calculated statistics grouped by their purpose and source. */
const StatsPanel = ({
    stats,
    onCalculate,
    isCalculating = false,
    gameRules,
    statSources = {},
    compact = false,
    requestData,
    catalog,
}) => {
    const { t, locale } = useTranslation();
    const names = useModifierNames();

    const [activeResultView, setActiveResultView] = useState("all");
    const explanation = useStatExplanation(requestData, gameRules, catalog);
    const statColumns = useMemo(
        () =>
            buildStatColumns({
                stats,
                gameRules,
                statSources,
                translateLabel: t,
                locale,
                requestData,
                catalog,
                drifName: names?.getName,
            }),
        [stats, gameRules, statSources, t, locale, requestData, catalog, names]
    );
    const visibleColumns = statColumns.filter((column) => {
        if (activeResultView === "all") return true;
        if (activeResultView === "stats") return column.title === "Statystyki podstawowe";
        if (activeResultView === "orbs") return column.title === "Orby";
        return column.title === "Drify";
    });

    return (
        <section
            className={`w-full border border-stone-700/70 bg-linear-to-b from-stone-900 to-black shadow-[0_0_30px_rgba(0,0,0,0.75)] ${compact ? "builder-stats-panel p-4" : "p-5 md:p-6"}`}
        >
            <div
                className={`flex flex-col gap-4 border-b-4 border-double border-red-900/70 optimizer-lock-frame pb-4 ${compact ? "mb-4" : "mb-6 md:flex-row md:items-end md:justify-between"}`}
            >
                <div>
                    <h3
                        className={`${compact ? "text-lg" : "text-xl md:text-2xl"} font-serif font-bold text-stone-200 uppercase tracking-[0.18em] drop-shadow-[0_2px_5px_rgba(0,0,0,1)]`}
                    >
                        {t(compact ? "Wynik buildu" : "Podsumowanie statystyk")}
                    </h3>
                </div>
                <button
                    type="button"
                    className="w-full border border-red-800 optimizer-lock-frame bg-linear-to-b from-red-900 to-black px-6 py-3 font-serif text-sm font-bold uppercase tracking-widest text-stone-200 shadow-[0_0_15px_rgba(153,27,27,0.35)] transition-all hover:border-red-600 hover:from-red-800 hover:shadow-[0_0_25px_rgba(220,38,38,0.45)] disabled:cursor-wait disabled:opacity-70 disabled:hover:border-red-800 disabled:hover:from-red-900 disabled:hover:shadow-[0_0_15px_rgba(153,27,27,0.35)] md:w-auto"
                    onClick={onCalculate}
                    disabled={isCalculating}
                >
                    {t(isCalculating ? "Przeliczanie..." : "Przelicz statystyki")}
                </button>
            </div>
            {statColumns.length === 0 ? (
                <div className="stats-empty-state">
                    <img src={crest} alt="" aria-hidden="true" />
                </div>
            ) : (
                <>
                    <TabList
                        className="stats-result-tabs"
                        label={t("Zakres wyniku")}
                        idPrefix="stats-result"
                        panelId="stats-result-panel"
                        active={activeResultView}
                        onChange={setActiveResultView}
                        tabs={[
                            { value: "all", label: "Wszystko" },
                            { value: "stats", label: "Statystyki" },
                            { value: "orbs", label: "Orby" },
                            { value: "drifs", label: "Drify" },
                        ]}
                    />
                    <div
                        id="stats-result-panel"
                        role="tabpanel"
                        aria-labelledby={`stats-result-tab-${activeResultView}`}
                        tabIndex={0}
                        className={`stats-result-content grid grid-cols-1 gap-5 ${compact || activeResultView !== "all" ? "" : "lg:grid-cols-3"}`}
                    >
                        {visibleColumns.map((column) => (
                            <StatSummaryColumn
                                key={column.title}
                                {...column}
                                onExplain={isCalculating ? undefined : explanation.open}
                            />
                        ))}
                    </div>
                </>
            )}
            {explanation.selected && (
                <StatExplanationDialog model={explanation} gameRules={gameRules} />
            )}
        </section>
    );
};

export default memo(StatsPanel);
