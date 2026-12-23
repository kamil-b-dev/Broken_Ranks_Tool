import { useTranslation } from "../../shared/i18n/useTranslation";
import "./styles/build-library.css";
import "./styles/build-comparison.css";
import "./styles/build-comparison-responsive.css";
import "../../shared/styles/workbench.css";
import "./styles/build-library-theme.css";
import { useMemo, useRef, useState } from "react";
import { MAX_SAVED_BUILDS } from "./buildLibraryStorage";
import BuildComparison from "./BuildComparison";
import BuildRenameForm from "./library/BuildRenameForm";
import SavedBuildList from "./library/SavedBuildList";
import LibraryBackupPanel from "./library-backup/LibraryBackupPanel";
import BuildRecordTools from "./library/BuildRecordTools";
import SharedBuildPreview from "./sharing/SharedBuildPreview";
import BuildComparisonRefresh from "./comparison/BuildComparisonRefresh";
import "./styles/build-tools.css";

const BuildLibraryWorkspace = ({
    active = true,
    builds,
    data,
    gameRules,
    onRename,
    onOverwrite,
    onLoad,
    onExport,
    onRemove,
    onOpenBuilder,
    library,
}) => {
    const { t, locale } = useTranslation();
    const importData = useMemo(() => ({ ...data, gameRules }), [data, gameRules]);

    const [selectedIds, setSelectedIds] = useState([]);
    const [query, setQuery] = useState("");
    const [order, setOrder] = useState("saved");
    const comparisonHeading = useRef(null);
    const listHeading = useRef(null);
    const backupHeading = useRef(null);
    const visibleBuilds = useMemo(() => {
        const normalize = (value) => String(value ?? "").toLocaleLowerCase(locale);
        const term = normalize(query.trim());
        const matching = builds.filter((build) =>
            [build.name, ...(build.tags || []), build.notes].some((value) =>
                normalize(value).includes(term)
            )
        );
        if (order === "name") return matching.sort((a, b) => a.name.localeCompare(b.name, locale));
        if (order === "newest") {
            const date = (build) => Date.parse(build.updatedAt || build.savedAt) || 0;
            return matching.sort((a, b) => date(b) - date(a));
        }
        return matching;
    }, [builds, locale, order, query]);
    const availableSelectedIds = useMemo(() => {
        const knownIds = new Set(builds.map((build) => build.id));
        return selectedIds.filter((id) => knownIds.has(id));
    }, [builds, selectedIds]);
    const selectedBuilds = useMemo(
        () => availableSelectedIds.flatMap((id) => builds.find((build) => build.id === id) || []),
        [availableSelectedIds, builds]
    );

    const toggleComparison = (id) => {
        setSelectedIds((current) => {
            const knownIds = new Set(builds.map((build) => build.id));
            const available = current.filter((currentId) => knownIds.has(currentId));
            if (available.includes(id)) return available.filter((currentId) => currentId !== id);
            if (available.length >= 3) return available;
            return [...available, id];
        });
    };

    return (
        <main
            id={active ? "workspace-content" : undefined}
            hidden={!active}
            className={`build-library-theme w-full flex-1 flex-col gap-4 ${active ? "flex" : "hidden"}`}
        >
            <section className="build-library-heading workbench">
                <div>
                    <h2>{t("Buildy lokalne")}</h2>
                    <p>{t("Otwórz zapisany build lub wybierz do trzech do porównania.")}</p>
                    <p className="build-library-storage">
                        {t("Zapisy w tej przeglądarce")} · {builds.length}/{MAX_SAVED_BUILDS}
                    </p>
                </div>
                {library && (
                    <button
                        type="button"
                        className="build-library-jump"
                        onClick={() => backupHeading.current?.focus()}
                    >
                        {t("Kopia całej biblioteki")} ↓
                    </button>
                )}
            </section>
            <SharedBuildPreview data={importData} library={library} onOpenBuilder={onOpenBuilder} />
            <div className="build-library-layout">
                <aside className="build-library-list-panel workbench">
                    <div className="build-library-panel-heading">
                        <div>
                            <h3 ref={listHeading} tabIndex={-1}>
                                {t("Zapisane buildy")}
                            </h3>
                        </div>
                        <small className="build-library-matches" aria-live="polite">
                            {t("Widoczne: {0} z {1}", [visibleBuilds.length, builds.length])}
                        </small>
                    </div>
                    <div className="build-library-filters">
                        <label>
                            {t("Szukaj buildu")}
                            <input
                                type="search"
                                value={query}
                                placeholder={t("Nazwa, oznaczenie lub notatka")}
                                onChange={(event) => setQuery(event.target.value)}
                            />
                        </label>
                        <label>
                            {t("Sortuj według")}
                            <select
                                value={order}
                                onChange={(event) => setOrder(event.target.value)}
                            >
                                <option value="saved">{t("Kolejność zapisu")}</option>
                                <option value="newest">{t("Ostatnio zmienione")}</option>
                                <option value="name">{t("Nazwa")}</option>
                            </select>
                        </label>
                        {query && (
                            <button
                                type="button"
                                className="build-library-jump"
                                onClick={() => setQuery("")}
                            >
                                {t("Wyczyść")}
                            </button>
                        )}
                    </div>
                    <div className="build-library-comparison-summary">
                        <span aria-live="polite">
                            {t("Wybrane do porównania: {0}/3", [availableSelectedIds.length])}
                        </span>
                        <button
                            type="button"
                            className="build-library-jump"
                            disabled={!availableSelectedIds.length}
                            onClick={() => comparisonHeading.current?.focus()}
                        >
                            {t("Przejdź do porównania")} ↓
                        </button>
                    </div>
                    <SavedBuildList
                        builds={visibleBuilds}
                        filtered={builds.length > 0 && visibleBuilds.length === 0}
                        selectedIds={availableSelectedIds}
                        onToggleComparison={toggleComparison}
                        onLoad={onLoad}
                        onOpenBuilder={onOpenBuilder}
                        onExport={onExport}
                        onOverwrite={onOverwrite}
                        onRemove={onRemove}
                        renderTools={(record) => (
                            <BuildRecordTools
                                key={`${record.id}-${record.updatedAt}`}
                                record={record}
                                data={importData}
                                library={library}
                            />
                        )}
                    />
                </aside>
                <section
                    className="build-comparison-panel workbench"
                    aria-labelledby="comparison-heading"
                >
                    <div className="build-library-panel-heading">
                        <div>
                            <h3 id="comparison-heading" ref={comparisonHeading} tabIndex={-1}>
                                {t("Porównywarka buildów")}
                            </h3>
                            <button
                                type="button"
                                className="build-library-jump build-library-return"
                                onClick={() => listHeading.current?.focus()}
                            >
                                ↑ {t("Wróć do listy buildów")}
                            </button>
                        </div>
                        {availableSelectedIds.length > 0 && (
                            <button type="button" onClick={() => setSelectedIds([])}>
                                {t("Wyczyść wybór")}
                            </button>
                        )}
                    </div>
                    <BuildComparisonRefresh
                        builds={selectedBuilds}
                        library={library}
                        data={importData}
                    />
                    <BuildComparison
                        builds={selectedBuilds}
                        items={data.items}
                        drifs={data.drifs}
                        gameRules={gameRules}
                    />
                </section>
            </div>
            <section className="build-library-manage workbench">
                <h3>{t("Zarządzaj zapisami")}</h3>
                <BuildRenameForm builds={builds} onRename={onRename} />
            </section>
            {library && (
                <div className="build-library-backup">
                    <h3 ref={backupHeading} tabIndex={-1}>
                        {t("Kopia całej biblioteki")}
                    </h3>
                    <LibraryBackupPanel library={library} data={importData} />
                </div>
            )}
        </main>
    );
};

export default BuildLibraryWorkspace;
