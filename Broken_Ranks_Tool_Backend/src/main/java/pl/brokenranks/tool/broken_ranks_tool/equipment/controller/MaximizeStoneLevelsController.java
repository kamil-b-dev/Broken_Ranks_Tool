package pl.brokenranks.tool.broken_ranks_tool.equipment.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsRequest;
import pl.brokenranks.tool.broken_ranks_tool.equipment.dto.MaximizeStoneLevelsResult;
import pl.brokenranks.tool.broken_ranks_tool.equipment.service.levels.MaximizeStoneLevelsService;

/** Exposes the same upgrade rules to desktop and mobile equipment editors. */
@RestController
@RequestMapping("/api/calculator")
@RequiredArgsConstructor
public class MaximizeStoneLevelsController {
    private final MaximizeStoneLevelsService service;

    @PostMapping("/maximize-levels")
    public MaximizeStoneLevelsResult maximize(
            @Valid @RequestBody MaximizeStoneLevelsRequest request) {
        return service.maximize(request);
    }
}
