import { useTranslation } from "../../shared/i18n/useTranslation";
import { requestEquipmentCatalog } from "../../features/equipment/useEquipmentCatalog";
import crest from "../../assets/ui/header-crest.webp";
import drifOptimizerIcon from "../../assets/ui/drif-optimizer.webp";
import equipmentBuilderIcon from "../../assets/ui/equipment-builder.webp";
import homeIcon from "../../assets/ui/home.webp";
import localBuildsIcon from "../../assets/ui/local-builds.webp";
import progressionPathIcon from "../../assets/ui/progression-path.webp";
import instructionsIcon from "../../assets/ui/instructions.webp";
import { APP_ROUTES } from "../useAppRoute";
import LanguageSwitcher from "../../shared/i18n/LanguageSwitcher";
import OptimizerLabelSettings from "../../features/optimizer/OptimizerLabelSettings";
import HelpButton from "../../features/help/HelpButton";
import { MAX_SAVED_BUILDS } from "../../features/builds/buildLibraryStorage";
import "./app-header.css";

const AppHeader = ({
    activeView,
    buildCount = 0,
    disabled,
    fileInputRef,
    onViewChange,
    onSaveBuild,
    onLoadBuild,
}) => {
    const { t } = useTranslation();
    return (
        <header className="app-masthead shrink-0">
            <a
                className="brand-lockup"
                href={APP_ROUTES.home}
                aria-label={t("Broken Ranks Tool — strona główna")}
                aria-current={activeView === "home" ? "page" : undefined}
                onClick={(event) => {
                    event.preventDefault();
                    onViewChange("home");
                }}
            >
                <div className="brand-crest" aria-hidden="true">
                    <img src={crest} alt="" />
                </div>
                <h1>{t("Broken Ranks Tool")}</h1>
            </a>
            <nav
                onPointerEnter={requestEquipmentCatalog}
                onFocus={requestEquipmentCatalog}
                className="main-switch"
                aria-label={t("Główne widoki aplikacji")}
            >
                <a
                    href={APP_ROUTES.home}
                    onClick={(event) => {
                        event.preventDefault();
                        onViewChange("home");
                    }}
                    aria-current={activeView === "home" ? "page" : undefined}
                    className={`flex-1 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-[0.15em] transition-all ${activeView === "home" ? "border-amber-700 bg-stone-900/90 text-stone-100 shadow-inner" : "border-transparent text-stone-500 hover:bg-stone-900/50 hover:text-stone-200"}`}
                >
                    <span className="main-switch-icon" aria-hidden="true">
                        <img src={homeIcon} alt="" draggable="false" />
                    </span>
                    <span className="main-switch-label">{t("Strona główna")}</span>
                </a>
                <a
                    href={APP_ROUTES.builder}
                    onClick={(event) => {
                        event.preventDefault();
                        if (!disabled) onViewChange("builder");
                    }}
                    aria-disabled={disabled || undefined}
                    aria-current={activeView === "builder" ? "page" : undefined}
                    className={`flex-1 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-[0.15em] transition-all ${activeView === "builder" ? "border-red-700 bg-stone-900/90 text-stone-100 shadow-inner" : "border-transparent text-stone-500 hover:bg-stone-900/50 hover:text-stone-200"}`}
                >
                    <span className="main-switch-icon" aria-hidden="true">
                        <img src={equipmentBuilderIcon} alt="" draggable="false" />
                    </span>
                    <span className="main-switch-label">{t("Kreator ekwipunku")}</span>
                </a>
                <a
                    href={APP_ROUTES.optimizer}
                    onClick={(event) => {
                        event.preventDefault();
                        if (!disabled) onViewChange("optimizer");
                    }}
                    aria-disabled={disabled || undefined}
                    aria-current={activeView === "optimizer" ? "page" : undefined}
                    className={`flex-1 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-[0.15em] transition-all ${activeView === "optimizer" ? "border-purple-500 bg-purple-950/30 text-purple-300 shadow-inner" : "border-transparent text-stone-500 hover:bg-stone-900/50 hover:text-stone-200"}`}
                >
                    <span className="main-switch-icon" aria-hidden="true">
                        <img src={drifOptimizerIcon} alt="" draggable="false" />
                    </span>
                    <span className="main-switch-label">{t("Optymalizator drifów")}</span>
                </a>
                <a
                    className={`flex-1 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-[0.15em] transition-all ${activeView === "progression" ? "border-amber-600 bg-amber-950/25 text-amber-200 shadow-inner" : "border-transparent text-stone-500 hover:bg-stone-900/50 hover:text-stone-200"}`}
                    href={APP_ROUTES.progression}
                    aria-current={activeView === "progression" ? "page" : undefined}
                    aria-disabled={disabled || undefined}
                    onClick={(event) => {
                        event.preventDefault();
                        if (!disabled) onViewChange("progression");
                    }}
                >
                    <span className="main-switch-icon" aria-hidden="true">
                        <img src={progressionPathIcon} alt="" draggable="false" />
                    </span>
                    <span className="main-switch-label">{t("Ścieżka rozwoju")}</span>
                </a>
                <a
                    href={APP_ROUTES.builds}
                    onClick={(event) => {
                        event.preventDefault();
                        if (!disabled) onViewChange("builds");
                    }}
                    aria-disabled={disabled || undefined}
                    aria-current={activeView === "builds" ? "page" : undefined}
                    className={`flex-1 border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-[0.15em] transition-all ${activeView === "builds" ? "border-amber-600 bg-amber-950/25 text-amber-200 shadow-inner" : "border-transparent text-stone-500 hover:bg-stone-900/50 hover:text-stone-200"}`}
                >
                    <span className="main-switch-icon" aria-hidden="true">
                        <img src={localBuildsIcon} alt="" draggable="false" />
                    </span>
                    <span className="main-switch-label">
                        {t("Buildy lokalne")}
                        <small>
                            {t(buildCount)}/{t(MAX_SAVED_BUILDS)}
                        </small>
                    </span>
                </a>
                <HelpButton
                    page
                    className="main-switch-instructions text-stone-500 hover:text-stone-200"
                    icon={<img src={instructionsIcon} alt="" draggable="false" />}
                />
            </nav>
            <div className="header-actions">
                <div className="interface-preferences">
                    <OptimizerLabelSettings />
                    <LanguageSwitcher />
                </div>
                <button
                    type="button"
                    onClick={onSaveBuild}
                    disabled={disabled || buildCount >= MAX_SAVED_BUILDS}
                    title={t(
                        buildCount >= MAX_SAVED_BUILDS ? "Biblioteka lokalna jest pełna" : undefined
                    )}
                    className="header-action header-action-primary"
                >
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M5 3h12l2 2v16H5V3Zm3 0v6h8V3M8 21v-8h8v8" />
                    </svg>
                    {t("Zapisz lokalnie")}
                </button>
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={disabled}
                    title={t(
                        "Wczytaj build zapisany w Broken Ranks Tool lub wyeksportowany z Broken HUD"
                    )}
                    className="header-action"
                >
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M3 6h7l2 2h9v12H3V6Zm9 11V10m0 0-3 3m3-3 3 3" />
                    </svg>
                    <span className="header-action-label">
                        {t("Wczytaj build")}
                        <small>{t("także z Broken HUD")}</small>
                    </span>
                </button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,text/plain,.json,.txt"
                    onChange={onLoadBuild}
                    className="hidden"
                />
            </div>
        </header>
    );
};

export default AppHeader;
