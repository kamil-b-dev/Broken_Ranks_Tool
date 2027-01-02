import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newProject, PROJECT_STORAGE_KEY } from "./progressionProject";
import useProgressionProjectStorage from "./useProgressionProjectStorage";

beforeEach(() => localStorage.clear());
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it("reports a failed save and recovers when the next user edit can be persisted", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
        throw new DOMException("Full", "QuotaExceededError");
    });
    const allowed = { current: true };
    const { result, rerender } = renderHook(
        ({ project }) => useProgressionProjectStorage(project, null, allowed),
        { initialProps: { project: newProject() } }
    );
    await waitFor(() => expect(result.current[0]).toContain("Nie udało się zapisać projektu"));
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBeNull();
    act(() => result.current[1](null));
    rerender({ project: { ...newProject(), balanceStats: true } });
    await waitFor(() => {
        expect(result.current[0]).toBeNull();
        expect(JSON.parse(localStorage.getItem(PROJECT_STORAGE_KEY)).project.balanceStats).toBe(
            true
        );
    });
});

it("preserves an unsupported draft until the user explicitly replaces it", async () => {
    localStorage.setItem(PROJECT_STORAGE_KEY, "unsupported draft");
    const allowed = { current: false };
    const { result, rerender } = renderHook(
        ({ project }) => useProgressionProjectStorage(project, "Unsupported version", allowed),
        { initialProps: { project: newProject() } }
    );
    expect(result.current[0]).toBe("Unsupported version");
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBe("unsupported draft");
    allowed.current = true;
    act(() => result.current[1](null));
    rerender({ project: { ...newProject(), minItemLevelGap: 10 } });
    await waitFor(() =>
        expect(JSON.parse(localStorage.getItem(PROJECT_STORAGE_KEY)).project.minItemLevelGap).toBe(
            10
        )
    );
});

it("keeps the migration warning visible after a successful save", async () => {
    const allowed = { current: true };
    const { result, rerender } = renderHook(
        ({ project }) => useProgressionProjectStorage(project, null, allowed),
        { initialProps: { project: newProject() } }
    );
    // The warning is set by the import event before its updated project is persisted.
    act(() => result.current[1]("Legacy project migrated"));
    rerender({ project: { ...newProject(), resSlots: ["ring1"] } });
    expect(result.current[0]).toBe("Legacy project migrated");
    await waitFor(() =>
        expect(JSON.parse(localStorage.getItem(PROJECT_STORAGE_KEY)).project.resSlots).toEqual([
            "ring1",
        ])
    );
});

it("does not overwrite a newer project saved by another tab", async () => {
    const allowed = { current: true };
    const { result, rerender } = renderHook(
        ({ project }) => useProgressionProjectStorage(project, null, allowed),
        { initialProps: { project: newProject() } }
    );
    await waitFor(() => expect(localStorage.getItem(PROJECT_STORAGE_KEY)).not.toBeNull());
    const other = JSON.parse(localStorage.getItem(PROJECT_STORAGE_KEY));
    other.project.minItemLevelGap = 25;
    const newer = JSON.stringify(other);
    localStorage.setItem(PROJECT_STORAGE_KEY, newer);
    rerender({ project: { ...newProject(), balanceStats: true } });
    await waitFor(() => expect(result.current[0]).toContain("innej karcie"));
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBe(newer);
});

it("serializes simultaneous tabs and permits identical initial saves", async () => {
    const allowed = { current: true };
    const first = renderHook(() =>
        useProgressionProjectStorage(newProject(), null, allowed, false, null)
    );
    const second = renderHook(() =>
        useProgressionProjectStorage(newProject(), null, allowed, false, null)
    );
    await waitFor(() => expect(localStorage.getItem(PROJECT_STORAGE_KEY)).not.toBeNull());
    expect(first.result.current[0]).toBeNull();
    expect(second.result.current[0]).toBeNull();
});

it("keeps the first save when two tabs start with different projects", async () => {
    const allowed = { current: true };
    const firstProject = { ...newProject(), minItemLevelGap: 10 };
    const secondProject = { ...newProject(), minItemLevelGap: 20 };
    const first = renderHook(() =>
        useProgressionProjectStorage(firstProject, null, allowed, false, null)
    );
    const second = renderHook(() =>
        useProgressionProjectStorage(secondProject, null, allowed, false, null)
    );
    await waitFor(() => expect(second.result.current[0]).toContain("innej karcie"));
    expect(first.result.current[0]).toBeNull();
    expect(JSON.parse(localStorage.getItem(PROJECT_STORAGE_KEY)).project.minItemLevelGap).toBe(10);
});

it("reports a lock failure without writing the draft", async () => {
    vi.spyOn(navigator.locks, "request").mockRejectedValueOnce(new Error("Lock unavailable"));
    const allowed = { current: true };
    const project = newProject();
    const { result } = renderHook(() => useProgressionProjectStorage(project, null, allowed));
    await waitFor(() => expect(result.current[0]).toContain("Nie udało się zapisać projektu"));
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBeNull();
});
