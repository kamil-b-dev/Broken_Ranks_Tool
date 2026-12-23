import { useTranslation } from "../../../shared/i18n/useTranslation";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import ItemReplacementPreview from "../preview/ItemReplacementPreview";
import "../styles/item-picker.css";

const PAGE_SIZE = 40;

export default function MobileItemPicker({
    items,
    slotLabel,
    onSelect,
    onClose,
    openerRef,
    backpackContent,
    currentItem,
    previewContext,
}) {
    const { t } = useTranslation();

    const [source, setSource] = useState("database");
    const dialog = useRef(null);
    const detailHeading = useRef(null);
    const resultButtons = useRef(new Map());
    const previousSelection = useRef(null);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(null);
    const [page, setPage] = useState(0);
    const [tier, setTier] = useState("");
    const [levelLimit, setLevelLimit] = useState("");
    const tiers = useMemo(
        () => [...new Set(items.map((item) => item.tier).filter(Boolean))],
        [items]
    );
    const levels = useMemo(
        () =>
            [
                ...new Set(items.map((item) => Number(item.reqLevel)).filter((level) => level > 0)),
            ].sort((a, b) => a - b),
        [items]
    );
    const index = useMemo(
        () =>
            items.map((item) => ({
                item,
                text: `${item.name} ${item.tier}`.toLocaleLowerCase("pl"),
            })),
        [items]
    );
    const visible = useMemo(() => {
        const search = query.trim().toLocaleLowerCase("pl");
        return index.filter(
            ({ item, text }) =>
                text.includes(search) &&
                (!tier || String(item.tier) === tier) &&
                (!levelLimit || Number(item.reqLevel) <= Number(levelLimit))
        );
    }, [index, query, tier, levelLimit]);
    const pageCount = Math.ceil(visible.length / PAGE_SIZE);
    const currentPage = Math.min(page, Math.max(0, pageCount - 1));
    const pageItems = visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
    useLayoutEffect(() => {
        const element = dialog.current;
        const opener = openerRef?.current || document.activeElement;
        element.showModal();
        return () => {
            element.close();
            if (opener?.isConnected) opener.focus();
            queueMicrotask(() => {
                if (opener?.isConnected && !document.querySelector("dialog[open]")) opener.focus();
            });
        };
    }, [openerRef]);
    useLayoutEffect(() => {
        if (selected) {
            detailHeading.current?.focus();
            dialog.current?.scrollTo?.({ top: 0 });
        } else if (previousSelection.current) {
            resultButtons.current.get(previousSelection.current.id)?.focus();
        }
        previousSelection.current = selected;
    }, [selected]);
    return (
        <dialog
            className="mobile-item-picker"
            ref={dialog}
            aria-labelledby="mobile-picker-title"
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    onClose();
                }
            }}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
        >
            <header>
                <h2 id="mobile-picker-title">
                    {t(slotLabel)}
                    {t(": wybór przedmiotu")}
                </h2>
                <button type="button" onClick={onClose} aria-label={t("Zamknij wybór przedmiotu")}>
                    ✕
                </button>
            </header>
            {backpackContent && (
                <div
                    className="builder-resource-switch"
                    role="group"
                    aria-label={t("Źródło przedmiotu")}
                >
                    <button
                        type="button"
                        aria-pressed={source === "database"}
                        onClick={() => setSource("database")}
                    >
                        {t("Baza danych")}
                    </button>
                    <button
                        type="button"
                        aria-pressed={source === "backpack"}
                        onClick={() => setSource("backpack")}
                    >
                        {t("Plecak")}
                    </button>
                </div>
            )}
            {source === "backpack" ? (
                backpackContent
            ) : selected ? (
                <div className="mobile-picker-detail">
                    <button type="button" className="mobile-back" onClick={() => setSelected(null)}>
                        {t("← Wyniki wyszukiwania")}
                    </button>
                    <h3 ref={detailHeading} tabIndex={-1}>
                        {selected.name}
                    </h3>
                    {currentItem && (
                        <p className="picker-current">
                            {t("Obecnie wyposażony przedmiot")}: <strong>{currentItem.name}</strong>
                        </p>
                    )}
                    <dl>
                        <div>
                            <dt>{t("Tier")}</dt>
                            <dd>{t(selected.tier)}</dd>
                        </div>
                        <div>
                            <dt>{t("Wymagany poziom")}</dt>
                            <dd>{t(selected.reqLevel || "—")}</dd>
                        </div>
                        <div>
                            <dt>{t("Pojemność")}</dt>
                            <dd>{t(selected.capacity || 0)}</dd>
                        </div>
                        {Object.entries(selected.stats || {}).map(([name, value]) => (
                            <div key={name}>
                                <dt>{t(name)}</dt>
                                <dd>{t(value)}</dd>
                            </div>
                        ))}
                    </dl>
                    {previewContext && (
                        <ItemReplacementPreview
                            key={selected.id}
                            {...previewContext}
                            items={items}
                            fixedItem={selected}
                        />
                    )}
                    {currentItem && (
                        <p className="picker-current">
                            {t("Wybór przedmiotu resetuje gwiazdki, orby i drify w tym slocie.")}
                        </p>
                    )}
                    <button
                        type="button"
                        className="mobile-primary"
                        onClick={() => onSelect(selected)}
                    >
                        {t("Wybierz przedmiot")}
                    </button>
                </div>
            ) : (
                <>
                    <label className="mobile-field">
                        {t("Szukaj przedmiotu")}
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setPage(0);
                            }}
                            placeholder={t("Nazwa lub tier")}
                        />
                    </label>
                    <div className="picker-filters">
                        <label className="mobile-field">
                            {t("Tier")}
                            <select
                                value={tier}
                                onChange={(event) => {
                                    setTier(event.target.value);
                                    setPage(0);
                                }}
                            >
                                <option value="">{t("Wszystkie")}</option>
                                {tiers.map((value) => (
                                    <option key={value} value={value}>
                                        {t(value)}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="mobile-field">
                            {t("Poziom maksymalny")}
                            <select
                                value={levelLimit}
                                onChange={(event) => {
                                    setLevelLimit(event.target.value);
                                    setPage(0);
                                }}
                            >
                                <option value="">{t("Dowolny")}</option>
                                {levels.map((value) => (
                                    <option key={value} value={value}>
                                        {t(value)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                    <p className="mobile-muted" role="status">
                        {t(visible.length)}
                        {t(" przedmiotów")}
                    </p>
                    {pageCount > 1 && (
                        <nav
                            className="mobile-picker-pagination"
                            aria-label={t("Strony przedmiotów")}
                        >
                            <button
                                type="button"
                                disabled={currentPage === 0}
                                onClick={() => setPage(currentPage - 1)}
                            >
                                {t("Poprzednia")}
                            </button>
                            <span aria-live="polite">
                                {t(currentPage + 1)} / {t(pageCount)}
                            </span>
                            <button
                                type="button"
                                disabled={currentPage === pageCount - 1}
                                onClick={() => setPage(currentPage + 1)}
                            >
                                {t("Następna")}
                            </button>
                        </nav>
                    )}
                    <div className="mobile-picker-results">
                        {pageItems.map(({ item }) => (
                            <button
                                type="button"
                                key={item.id}
                                ref={(element) => {
                                    if (element) resultButtons.current.set(item.id, element);
                                    else resultButtons.current.delete(item.id);
                                }}
                                onClick={() => setSelected(item)}
                            >
                                <strong>{item.name}</strong>
                                <span>
                                    {t("Tier ")}
                                    {t(item.tier)}
                                    {t(" · pojemność ")}
                                    {t(item.capacity || 0)}
                                    {item.reqLevel ? ` · ${t("Poziom")} ${t(item.reqLevel)}` : ""}
                                </span>
                                {String(currentItem?.id) === String(item.id) && (
                                    <small className="picker-current">
                                        {t("Obecnie wyposażony przedmiot")}
                                    </small>
                                )}
                            </button>
                        ))}
                    </div>
                    {!visible.length && <p>{t("Brak pasujących przedmiotów.")}</p>}
                    {(query || tier || levelLimit) && (
                        <button
                            type="button"
                            className="mobile-back"
                            onClick={() => {
                                setQuery("");
                                setTier("");
                                setLevelLimit("");
                                setPage(0);
                            }}
                        >
                            {t("Zresetuj filtry")}
                        </button>
                    )}
                </>
            )}
        </dialog>
    );
}
