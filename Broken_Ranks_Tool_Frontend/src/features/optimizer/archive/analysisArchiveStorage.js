import { validImportedAnalysis } from "./analysisArchiveImport";

export const ANALYSIS_ARCHIVE_KEY = "broken-ranks-tool.analysis-archive.v1";
export const MAX_SAVED_ANALYSES = 100;
export const MAX_BYTES = 4 * 1024 * 1024;
export const readAnalysisArchive = (storage = localStorage) => {
    const raw = storage.getItem(ANALYSIS_ARCHIVE_KEY);
    if (raw == null) return [];
    try {
        if (new TextEncoder().encode(raw).length > MAX_BYTES) throw new Error();
        const value = JSON.parse(raw);
        if (
            value.version !== 1 ||
            !Array.isArray(value.entries) ||
            value.entries.length > MAX_SAVED_ANALYSES ||
            value.entries.some(
                (entry) =>
                    typeof entry.id !== "string" ||
                    typeof entry.savedAt !== "string" ||
                    !entry.document?.status ||
                    !entry.document?.input ||
                    (entry.document.status.nextVariants != null &&
                        (!Array.isArray(entry.document.status.nextVariants) ||
                            entry.document.status.nextVariants.length > 6))
            )
        )
            throw new Error();
        return value.entries;
    } catch {
        throw new Error(
            "Archiwum analiz jest uszkodzone. Pobierz jego kopię przed odzyskaniem danych."
        );
    }
};
const mutate = async (update) => {
    if (!navigator.locks?.request)
        throw new Error(
            "Bezpieczny zapis archiwum wymaga HTTPS lub localhost i obsługi Web Locks."
        );
    return navigator.locks.request(ANALYSIS_ARCHIVE_KEY, { mode: "exclusive" }, () => {
        const entries = update(readAnalysisArchive());
        if (entries.length > MAX_SAVED_ANALYSES)
            throw new Error("Archiwum mieści 100 analiz. Usuń wybraną starszą analizę.");
        const json = JSON.stringify({ version: 1, entries });
        if (new TextEncoder().encode(json).length > MAX_BYTES)
            throw new Error(
                "Archiwum przekracza 4 MB. Usuń starszą analizę lub pobierz ją do pliku."
            );
        localStorage.setItem(ANALYSIS_ARCHIVE_KEY, json);
        return entries;
    });
};
export const saveAnalysis = (document) =>
    mutate((entries) => {
        if (!document?.status || !document.input)
            throw new Error("Brak zakończonej analizy do zapisania.");
        if (entries.length >= MAX_SAVED_ANALYSES)
            throw new Error(
                `Archiwum mieści ${MAX_SAVED_ANALYSES} analiz. Usuń wybraną starszą analizę.`
            );
        return [
            ...entries,
            {
                id: crypto.randomUUID(),
                savedAt: new Date().toISOString(),
                document: structuredClone(document),
            },
        ];
    });
export const removeAnalysis = (id) =>
    mutate((entries) => entries.filter((entry) => entry.id !== id));

export const recoverAnalysisArchive = async () => {
    if (!navigator.locks?.request)
        throw new Error(
            "Bezpieczny zapis archiwum wymaga HTTPS lub localhost i obsługi Web Locks."
        );
    return navigator.locks.request(ANALYSIS_ARCHIVE_KEY, { mode: "exclusive" }, () => {
        try {
            return readAnalysisArchive();
        } catch {
            /* Preserve exact bytes before unlocking writes. */
        }
        const raw = localStorage.getItem(ANALYSIS_ARCHIVE_KEY);
        const key = `${ANALYSIS_ARCHIVE_KEY}.recovery.${crypto.randomUUID()}`;
        localStorage.setItem(key, raw);
        if (localStorage.getItem(key) !== raw)
            throw new Error("Nie udało się zachować kopii archiwum.");
        localStorage.setItem(ANALYSIS_ARCHIVE_KEY, JSON.stringify({ version: 1, entries: [] }));
        return [];
    });
};

// Import is append-only. A colliding ID is skipped when identical, or copied under
// a fresh ID when its content differs. No active build or existing analysis is changed.
export const exportAnalysisArchive = () =>
    JSON.stringify({ version: 1, entries: readAnalysisArchive() });

export async function importAnalysisArchive(file) {
    // Allow whitespace in historical, pretty-printed single-analysis downloads;
    // the canonical stored archive must still fit the 4 MiB limit.
    if (!file || file.size > MAX_BYTES * 4) throw new Error("Plik analiz jest zbyt duży.");
    let records;
    try {
        const value = JSON.parse(await file.text());
        records = value?.version === 1 && Array.isArray(value.entries) ? value.entries : [value];
        if (records.length > MAX_SAVED_ANALYSES || !records.every(validImportedAnalysis))
            throw new Error();
        if (new Set(records.map((record) => record.id)).size !== records.length) throw new Error();
    } catch {
        throw new Error("Plik nie zawiera poprawnych analiz.");
    }
    return mutate((existing) => {
        const result = [...existing];
        const ids = new Set([...existing, ...records].map((record) => record.id));
        for (const record of records) {
            const previous = result.find((entry) => entry.id === record.id);
            if (previous && JSON.stringify(previous) === JSON.stringify(record)) continue;
            if (previous) {
                let id;
                do {
                    id = crypto.randomUUID();
                } while (ids.has(id));
                ids.add(id);
                result.push({ ...record, id });
            } else result.push(record);
        }
        return result;
    });
}
