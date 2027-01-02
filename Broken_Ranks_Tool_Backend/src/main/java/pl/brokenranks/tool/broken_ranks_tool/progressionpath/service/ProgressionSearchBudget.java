package pl.brokenranks.tool.broken_ranks_tool.progressionpath.service;

import java.time.Duration;
import java.util.function.LongSupplier;
import org.springframework.http.HttpStatus;
import pl.brokenranks.tool.broken_ranks_tool.core.web.error.ApiErrorCode;
import pl.brokenranks.tool.broken_ranks_tool.core.web.error.ApiException;

/** Per-request cooperative limits for the progression planner's expensive search. */
final class ProgressionSearchBudget {
    private static final int MAX_ATTEMPTS = 100_000;
    private static final Duration MAX_DURATION = Duration.ofSeconds(30);

    private final LongSupplier clock;
    private final long started;
    private final long maxNanos;
    private final int maxAttempts;
    private int attempts;

    ProgressionSearchBudget() {
        this(System::nanoTime, MAX_DURATION, MAX_ATTEMPTS);
    }

    ProgressionSearchBudget(LongSupplier clock, Duration duration, int maxAttempts) {
        this.clock = clock;
        this.started = clock.getAsLong();
        this.maxNanos = duration.toNanos();
        this.maxAttempts = maxAttempts;
    }

    void attempt() {
        checkTime();
        if (++attempts > maxAttempts) throw exhausted();
    }

    void checkTime() {
        if (Thread.currentThread().isInterrupted() || clock.getAsLong() - started >= maxNanos)
            throw exhausted();
    }

    int attempts() {
        return attempts;
    }

    private ApiException exhausted() {
        return new ApiException(
                HttpStatus.SERVICE_UNAVAILABLE,
                ApiErrorCode.PLANNING_LIMIT_EXCEEDED,
                "Generowanie ścieżki przekroczyło limit obliczeń. Spróbuj uprościć cel.");
    }
}
