package pl.brokenranks.tool.broken_ranks_tool.equipment.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import pl.brokenranks.tool.broken_ranks_tool.core.config.SecurityConfig;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.levels.MaximizeStoneLevelsService;

@WebMvcTest(MaximizeStoneLevelsController.class)
@Import(SecurityConfig.class)
class MaximizeStoneLevelsControllerTests {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private MaximizeStoneLevelsService service;

    @Test
    void returnsLevelPatchesWithoutUnrelatedFields() throws Exception {
        when(service.maximize(any()))
                .thenReturn(
                        new MaximizeStoneLevelsResult(
                                Map.of(
                                        "helmet",
                                        new MaximizeStoneLevelsResult.SlotUpdate(
                                                Map.of("0", 21), null)),
                                List.of()));
        mockMvc.perform(
                        post("/api/calculator/maximize-levels")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"kind\":\"DRIFS\",\"slots\":{\"helmet\":{\"itemId\":9,\"drifIds\":[1]}}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.updates.helmet.drifLevels.0").value(21))
                .andExpect(jsonPath("$.updates.helmet.orbLevels").doesNotExist());
        verify(service).maximize(any(MaximizeStoneLevelsRequest.class));
    }

    @Test
    void rejectsMissingFieldsAndOversizedStoneLists() throws Exception {
        mockMvc.perform(
                        post("/api/calculator/maximize-levels")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"slots\":{}}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(
                        post("/api/calculator/maximize-levels")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"kind\":\"ORBS\",\"slots\":{\"helmet\":{\"orbIds\":[1,2,3]}}}"))
                .andExpect(status().isBadRequest());
    }
}
