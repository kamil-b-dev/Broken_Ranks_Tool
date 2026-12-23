import ReorganizationGoalsPanel from "./reorganization/ReorganizationGoalsPanel";
import { useTranslation } from "../../shared/i18n/useTranslation";
import AdvisorGoalsPanel from "./advisor/AdvisorGoalsPanel";
import OptimizerBonusColumn from "./OptimizerBonusColumn";
import OptimizerPriorityList from "./OptimizerPriorityList";
import OptimizerPriorityToolbar from "./OptimizerPriorityToolbar";
import SimpleProfileGoalsPanel from "./simple-profile/SimpleProfileGoalsPanel";

/** Editable goals, priorities, and settings. */
const OptimizerGoalsColumn = ({
    activeMobileColumn,
    settings,
    onSettingsChange,
    stats,
    gameRules,
    priorities,
    priorityCount = priorities.length,
    availableBonuses,
    searchQuery,
    selectedCategory,
    categoryLabels,
    onSearchChange,
    onCategoryChange,
    onSelectBonus,
    sortDirection,
    categorySorted,
    hiddenPriorityCategories,
    priorityCategoryCounts,
    expandedPriorities,
    currentDetails,
    onTogglePriority,
    onRemovePriority,
    onUpdatePriority,
    configFiles,
    onSort,
    onSortCategories,
    onTogglePriorityCategory,
    onShowAllPriorityCategories,
    onToggleExpanded,
    onClear,
    isOptimizing,
    reorganizationStatus,
    advisorSection = "all",
}) => {
    const { t } = useTranslation();
    return (
        <section
            className={`optimizer-workspace-column optimizer-goals-column ${["bonuses", "priorities"].includes(activeMobileColumn) ? "flex" : "hidden"} flex-col lg:flex`}
            aria-labelledby="optimizer-goals-heading"
        >
            <h3 id="optimizer-goals-heading" className="sr-only">
                {t(settings.mode === "REORGANIZE" ? "Zadanie" : "Cele optymalizacji")}
            </h3>
            {settings.mode === "ADVISOR" ? (
                <AdvisorGoalsPanel
                    section={advisorSection}
                    stats={stats || {}}
                    gameRules={gameRules}
                    settings={settings}
                    onChange={onSettingsChange}
                />
            ) : settings.mode === "REORGANIZE" ? (
                <ReorganizationGoalsPanel
                    section="operations"
                    settings={settings}
                    onChange={onSettingsChange}
                    disabled={isOptimizing}
                    result={reorganizationStatus}
                />
            ) : settings.configurationMode === "SIMPLE" ? (
                <SimpleProfileGoalsPanel settings={settings} onChange={onSettingsChange} />
            ) : (
                <div className="optimizer-goals-workspace">
                    <OptimizerBonusColumn
                        active={activeMobileColumn === "bonuses"}
                        bonuses={availableBonuses}
                        searchQuery={searchQuery}
                        selectedCategory={selectedCategory}
                        categoryLabels={categoryLabels}
                        onSearchChange={onSearchChange}
                        onCategoryChange={onCategoryChange}
                        onSelect={onSelectBonus}
                    />
                    <div
                        className={`optimizer-priority-column ${activeMobileColumn === "priorities" ? "flex" : "hidden"} min-h-0 flex-col lg:flex`}
                    >
                        <OptimizerPriorityToolbar
                            fileInputRef={configFiles.inputRef}
                            priorityCount={priorityCount}
                            sortDirection={sortDirection}
                            categorySorted={categorySorted}
                            hiddenCategories={hiddenPriorityCategories}
                            categoryCounts={priorityCategoryCounts}
                            anyExpanded={expandedPriorities.size > 0}
                            onLoad={configFiles.load}
                            onSave={configFiles.save}
                            onSort={onSort}
                            onSortCategories={onSortCategories}
                            onToggleCategory={onTogglePriorityCategory}
                            onShowAllCategories={onShowAllPriorityCategories}
                            onToggleExpanded={onToggleExpanded}
                            onClear={onClear}
                        />
                        {priorityCount === 0 && (
                            <p className="optimizer-flow-empty-goals">
                                {t("Dodaj bonus i ustaw priorytet oraz limity.")}
                            </p>
                        )}
                        <OptimizerPriorityList
                            priorities={priorities}
                            hiddenCount={priorityCount - priorities.length}
                            expandedPriorities={expandedPriorities}
                            currentDetails={settings.mode === "REORGANIZE" ? [] : currentDetails}
                            maxCaps={gameRules?.drifMaxCaps}
                            onToggle={onTogglePriority}
                            onRemove={onRemovePriority}
                            onUpdate={onUpdatePriority}
                            configurationMode={
                                settings.mode === "REORGANIZE"
                                    ? "ADVANCED"
                                    : settings.configurationMode || "ADVANCED"
                            }
                        />
                    </div>
                </div>
            )}
        </section>
    );
};

export default OptimizerGoalsColumn;
