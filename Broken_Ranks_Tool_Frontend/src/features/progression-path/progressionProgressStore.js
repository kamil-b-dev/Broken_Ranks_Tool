import { persistImportedProgress } from "./progressionProjectBackup";
import {
    PROGRESSION_PROGRESS_KEY,
    isValidProgressionProgress,
    readProgressionProgress,
    writeProgressionProgress,
} from "./progressionProgress";

/** Serialize checkpoint comparisons and writes across tabs where Web Locks are available. */
export function createProgressionProgressStore(storage) {
    let expected;
    const getStorage = () => storage ?? globalThis.localStorage;
    const locked = async (operation) =>
        globalThis.navigator?.locks?.request
            ? navigator.locks.request(PROGRESSION_PROGRESS_KEY, { mode: "exclusive" }, operation)
            : operation();

    return {
        async refresh() {
            try {
                return await locked(() => {
                    const target = getStorage();
                    expected = target.getItem(PROGRESSION_PROGRESS_KEY);
                    return readProgressionProgress(target);
                });
            } catch {
                expected = undefined;
                return readProgressionProgress();
            }
        },
        async save(value, { preservePrevious = false } = {}) {
            try {
                return await locked(() => {
                    const record = { version: 1, ...value };
                    if (!isValidProgressionProgress(record)) return "failed";
                    const target = getStorage();
                    const actual = target.getItem(PROGRESSION_PROGRESS_KEY);
                    const serialized = JSON.stringify(record);
                    if (actual === serialized) {
                        expected = actual;
                        return "saved";
                    }
                    // Never overwrite a checkpoint changed by another tab since refresh.
                    if (expected === undefined) return "failed";
                    if (actual !== expected) return "conflict";
                    const saved = preservePrevious
                        ? persistImportedProgress(record, target)
                        : writeProgressionProgress(record, target);
                    if (!saved) return "failed";
                    expected = serialized;
                    return "saved";
                });
            } catch {
                return "failed";
            }
        },
    };
}
