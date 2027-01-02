import { useCallback, useLayoutEffect, useRef } from "react";
import { createBuildPayload } from "./buildPayload";

const requireUnchangedInput = (started, current) => {
    if (started !== current)
        throw new Error("Ekwipunek zmienił się podczas wczytywania buildu. Spróbuj ponownie.");
};

/** Owns snapshot and JSON transfer operations for the shared equipment state. */
export const useEquipmentBuildTransfer = ({
    data,
    requestData,
    characterConfig,
    lockedSlots,
    lockedDrifs,
    stats,
    statSources,
    setRequestData,
    setCharacterConfig,
    replaceLocks,
    restoreStats,
    calculateStatsFor,
    markEquipmentChanged,
    backpack,
    setBackpack,
    onBuildImported,
}) => {
    const importVersion = useRef(0);
    const inputRevision = useRef(0);
    // A slow import must not replace edits made after the import started.
    useLayoutEffect(() => {
        inputRevision.current++;
    }, [requestData, characterConfig, lockedSlots, lockedDrifs, backpack, data]);
    const invalidateBuildImport = useCallback(() => {
        importVersion.current += 1;
    }, []);
    useLayoutEffect(() => invalidateBuildImport, [invalidateBuildImport]);
    const snapshot = useRef({
        requestData,
        characterConfig,
        lockedSlots,
        lockedDrifs,
        stats,
        statSources,
        backpack,
    });
    useLayoutEffect(() => {
        snapshot.current = {
            requestData,
            characterConfig,
            lockedSlots,
            lockedDrifs,
            stats,
            statSources,
            backpack,
        };
    }, [requestData, characterConfig, lockedSlots, lockedDrifs, stats, statSources, backpack]);
    const createBuildSnapshot = useCallback(
        () => ({
            payload: createBuildPayload(snapshot.current),
            stats: snapshot.current.stats,
            statSources: snapshot.current.statSources,
        }),
        []
    );

    const applyImportedBuild = useCallback(
        (importedBuild) => {
            setRequestData(importedBuild.requestData);
            setCharacterConfig(importedBuild.characterConfig);
            replaceLocks(importedBuild.lockedSlots, importedBuild.lockedDrifs);
            setBackpack?.(importedBuild.backpack || []);
            onBuildImported?.();
            // Persisted statistics describe the catalogue at save time, not the current rules.
            restoreStats(null);
            markEquipmentChanged();
            void calculateStatsFor(importedBuild.requestData);
        },
        [
            calculateStatsFor,
            markEquipmentChanged,
            replaceLocks,
            restoreStats,
            setCharacterConfig,
            setRequestData,
            setBackpack,
            onBuildImported,
        ]
    );

    const loadBuildSnapshot = useCallback(
        async (snapshot) => {
            const version = ++importVersion.current;
            const input = inputRevision.current;
            const { parseBuildPayload } = await import("./buildFile");
            if (version !== importVersion.current) return false;
            requireUnchangedInput(input, inputRevision.current);
            const importedBuild = parseBuildPayload(snapshot?.payload, data);
            applyImportedBuild(importedBuild);
            return true;
        },
        [applyImportedBuild, data]
    );

    const loadBuildFromFile = useCallback(
        async (file) => {
            const version = ++importVersion.current;
            const input = inputRevision.current;
            try {
                const { parseBuildFile } = await import("./buildFile");
                if (version !== importVersion.current) return false;
                const importedBuild = await parseBuildFile(file, data);
                if (version !== importVersion.current) return false;
                requireUnchangedInput(input, inputRevision.current);
                applyImportedBuild(importedBuild);
                return importedBuild.importSummary || null;
            } catch (error) {
                if (version !== importVersion.current) return false;
                throw error;
            }
        },
        [applyImportedBuild, data]
    );

    return { loadBuildFromFile, createBuildSnapshot, loadBuildSnapshot, invalidateBuildImport };
};
