import apiClient from "./axiosConfig";
import { postCalculation } from "./calculationCooldown";

/** Loads the complete data set required to initialize the equipment tool. */
export const fetchInitialEquipmentData = async (options) => {
    const response = await (options
        ? apiClient.get("/initial-data", options)
        : apiClient.get("/initial-data"));
    return response.data;
};

/** Calculates final statistics for the current equipment request. */
export const calculateEquipmentStats = async (requestData, options) => {
    const response = await (options
        ? apiClient.post("/calculator/calculate", requestData, options)
        : apiClient.post("/calculator/calculate", requestData));
    return response.data;
};

/** Asks the backend to maximize levels without changing the selected stones. */
export const maximizeEquipmentStoneLevels = async (request, options) => {
    const response = await apiClient.post("/calculator/maximize-levels", request, options);
    return response.data;
};

/** Requests source contributions only when the player opens a statistic. */
export const explainEquipmentStats = async (requestData, options) => {
    const response = await apiClient.post(
        "/calculator/calculate?explain=true",
        requestData,
        options
    );
    return response.data;
};

/** Requests an optimized drif setup from the backend. */
export const optimizeEquipmentDrifs = async (optimizationRequest) => {
    const response = await postCalculation("/optimizer/drifs", optimizationRequest);
    return response.data;
};

/** Stops the search; its original request still returns already verified recommendations. */
export const cancelAdvisorOptimization = async ({ runId, cancellationToken }) => {
    const response = await apiClient.post(
        `/optimizer/advisor/${encodeURIComponent(runId)}/cancel`,
        null,
        { headers: { "X-Advisor-Cancellation-Token": cancellationToken } }
    );
    return response.data;
};
