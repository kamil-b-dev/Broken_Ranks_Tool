import { useEffect, useState, useSyncExternalStore } from "react";
import { PROJECT_STORAGE_KEY, projectPayload, writeProjectDraft } from "./progressionProject";

const SAVE_ERROR = "Nie udało się zapisać projektu lokalnie. Możesz pobrać go do pliku.";
const CONFLICT =
    "Projekt zmienił się w innej karcie. Pobierz projekt lub odśwież stronę, aby wczytać nowszy zapis.";

/** Keeps storage failures observable without copying external state into an Effect update. */
export default function useProgressionProjectStorage(
    project,
    initialWarning,
    persistAllowed,
    preservePrevious = false,
    initialRaw
) {
    const [storage] = useState(() => {
        let warning = initialWarning;
        let preserve = preservePrevious;
        let expected = initialRaw;
        if (expected === undefined) {
            try {
                expected = localStorage.getItem(PROJECT_STORAGE_KEY);
            } catch {
                // A later explicit edit can retry storage access.
            }
        }
        const listeners = new Set();
        const publish = (next) => {
            if (warning === next) return;
            warning = next;
            listeners.forEach((listener) => listener());
        };
        return {
            subscribe: (listener) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
            snapshot: () => warning,
            publish,
            save: (value, isCurrent) => {
                const commit = () => {
                    if (!isCurrent()) return;
                    const actual = localStorage.getItem(PROJECT_STORAGE_KEY);
                    if (expected !== undefined && actual !== expected) {
                        if (actual === JSON.stringify(projectPayload(value))) {
                            expected = actual;
                            preserve = false;
                            return;
                        }
                        publish(CONFLICT);
                        return;
                    }
                    expected = writeProjectDraft(value, preserve);
                    preserve = false;
                };
                const failed = () => {
                    if (isCurrent()) publish(SAVE_ERROR);
                };
                try {
                    // Cooperating tabs serialize the comparison and write where Web Locks are available.
                    if (globalThis.navigator?.locks?.request)
                        navigator.locks
                            .request(PROJECT_STORAGE_KEY, { mode: "exclusive" }, commit)
                            .catch(failed);
                    else commit();
                } catch {
                    failed();
                }
            },
        };
    });
    const warning = useSyncExternalStore(storage.subscribe, storage.snapshot, storage.snapshot);
    useEffect(() => {
        let active = true;
        if (persistAllowed.current) storage.save(project, () => active);
        return () => {
            active = false;
        };
    }, [project, persistAllowed, storage]);
    return [warning, storage.publish];
}
