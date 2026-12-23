import { parseProject, projectPayload } from "./progressionProject";
import {
    isValidProgressionProgress,
    PROGRESSION_PROGRESS_KEY,
    progressionInputKey,
} from "./progressionProgress";

export function matchingCheckpoint(project, value) {
    if (!isValidProgressionProgress(value) || value.inputKey !== progressionInputKey(project))
        return null;
    return {
        version: 1,
        inputKey: value.inputKey,
        planKey: value.planKey,
        playerLevel: value.playerLevel,
        completed: [...value.completed],
        ...(value.prepared != null ? { prepared: [...value.prepared] } : {}),
    };
}

/** Optional envelope field: old v3 readers still recover the project, even without the checklist. */
export function projectBackupPayload(project, progress) {
    const checkpoint = matchingCheckpoint(project, progress);
    return { ...projectPayload(project), ...(checkpoint ? { progress: checkpoint } : {}) };
}

export function parseProjectBackup(payload, data) {
    const project = parseProject(payload, data);
    if (!Object.hasOwn(payload, "progress")) return { project, progress: null };
    const progress = matchingCheckpoint(project, payload.progress);
    if (!progress || payload.version !== 3) throw new Error("Niepoprawny postęp w pliku projektu.");
    return { project, progress };
}

export function downloadProjectBackup(project, progress) {
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(projectBackupPayload(project, progress), null, 2)], {
            type: "application/json",
        })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "broken-ranks-sciezka-rozwoju.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Preserve the previous checkpoint before explicitly replacing it, including on quota failure. */
export function persistImportedProgress(value, storage) {
    if (!isValidProgressionProgress(value)) return false;
    try {
        storage ??= localStorage;
        const previous = storage.getItem(PROGRESSION_PROGRESS_KEY);
        const serialized = JSON.stringify(value);
        if (previous != null && previous !== serialized) {
            const recoveryKey = `${PROGRESSION_PROGRESS_KEY}.recovery.${crypto.randomUUID()}`;
            storage.setItem(recoveryKey, previous);
            if (storage.getItem(recoveryKey) !== previous) return false;
        }
        // The storage API replaces a value atomically; failure leaves the old bytes intact.
        storage.setItem(PROGRESSION_PROGRESS_KEY, serialized);
        return true;
    } catch {
        return false;
    }
}
