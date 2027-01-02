package pl.brokenranks.tool.broken_ranks_tool.progressionpath.service;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import pl.brokenranks.tool.broken_ranks_tool.core.web.error.ApiErrorCode;
import pl.brokenranks.tool.broken_ranks_tool.core.web.error.ApiException;

class ProgressionSearchBudgetTests {
    @Test
    void acceptsExactlyTheAllowedNumberOfAttempts() {
        var clock = new AtomicLong();
        var budget = new ProgressionSearchBudget(clock::get, Duration.ofSeconds(1), 2);
        budget.attempt();
        budget.attempt();
        assertEquals(2, budget.attempts());
        assertExhausted(assertThrows(ApiException.class, budget::attempt));
    }

    @Test
    void checksElapsedTimeBetweenPhasesWithoutCountingAnAttempt() {
        var clock = new AtomicLong(100);
        var budget = new ProgressionSearchBudget(clock::get, Duration.ofNanos(10), 2);
        clock.set(109);
        budget.checkTime();
        clock.set(110);
        assertExhausted(assertThrows(ApiException.class, budget::checkTime));
        assertEquals(0, budget.attempts());
    }

    @Test
    void respectsInterruptionWithoutClearingTheFlag() {
        var budget = new ProgressionSearchBudget(() -> 0L, Duration.ofSeconds(1), 2);
        Thread.currentThread().interrupt();
        try {
            assertExhausted(assertThrows(ApiException.class, budget::attempt));
            assertTrue(Thread.currentThread().isInterrupted());
        } finally {
            Thread.interrupted();
        }
    }

    private static void assertExhausted(ApiException error) {
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, error.getStatus());
        assertEquals(ApiErrorCode.PLANNING_LIMIT_EXCEEDED, error.getCode());
    }
}
