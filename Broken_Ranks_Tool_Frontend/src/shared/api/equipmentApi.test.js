import { beforeEach, describe, expect, it, vi } from "vitest";
import apiClient from "./axiosConfig";
import {
    calculateEquipmentStats,
    cancelAdvisorOptimization,
    fetchInitialEquipmentData,
    maximizeEquipmentStoneLevels,
    optimizeEquipmentDrifs,
} from "./equipmentApi";

vi.mock("./axiosConfig", () => ({
    default: { get: vi.fn(), post: vi.fn() },
}));

describe("equipmentApi", () => {
    beforeEach(() => vi.clearAllMocks());

    it("returns response data from every public API endpoint", async () => {
        apiClient.get.mockResolvedValueOnce({ data: { items: [] } });
        apiClient.post
            .mockResolvedValueOnce({ data: { stats: { hp: 10 } } })
            .mockResolvedValueOnce({ data: { summary: { success: true } } })
            .mockResolvedValueOnce({ data: { cancelled: true } });

        await expect(fetchInitialEquipmentData()).resolves.toEqual({ items: [] });
        await expect(calculateEquipmentStats({ slots: {} })).resolves.toEqual({
            stats: { hp: 10 },
        });
        await expect(optimizeEquipmentDrifs({ priorities: {} })).resolves.toEqual({
            summary: { success: true },
        });
        await expect(
            cancelAdvisorOptimization({ runId: "run id/1", cancellationToken: "secret" })
        ).resolves.toEqual({
            cancelled: true,
        });

        expect(apiClient.get).toHaveBeenCalledWith("/initial-data");
        expect(apiClient.post).toHaveBeenNthCalledWith(1, "/calculator/calculate", { slots: {} });
        expect(apiClient.post).toHaveBeenNthCalledWith(2, "/optimizer/drifs", {
            priorities: {},
        });
        expect(apiClient.post).toHaveBeenNthCalledWith(
            3,
            "/optimizer/advisor/run%20id%2F1/cancel",
            null,
            { headers: { "X-Advisor-Cancellation-Token": "secret" } }
        );
    });
    it("requests level maximization using the calculator endpoint", async () => {
        apiClient.post.mockResolvedValueOnce({ data: { updates: {}, warnings: [] } });
        const request = { kind: "DRIFS", slots: {} };
        const options = { signal: new AbortController().signal };
        await expect(maximizeEquipmentStoneLevels(request, options)).resolves.toEqual({
            updates: {},
            warnings: [],
        });
        expect(apiClient.post).toHaveBeenCalledWith(
            "/calculator/maximize-levels",
            request,
            options
        );
    });
});
