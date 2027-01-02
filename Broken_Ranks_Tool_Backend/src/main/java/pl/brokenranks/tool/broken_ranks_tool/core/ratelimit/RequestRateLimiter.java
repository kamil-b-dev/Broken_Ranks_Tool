package pl.brokenranks.tool.broken_ranks_tool.core.ratelimit;

import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/** Maintains bounded, in-memory fixed-window counters for one application instance. */
public class RequestRateLimiter {

    private static final long WINDOW_SECONDS = 60;

    private final Clock clock;
    private final Map<ClientKey, WindowCounter> clientCounters = new HashMap<>();
    private final Map<RateLimitPolicy, WindowCounter> globalCounters = new HashMap<>();
    private long clientWindow = Long.MIN_VALUE;

    public RequestRateLimiter() {
        this(Clock.systemUTC());
    }

    RequestRateLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Atomically consumes both the client and global allowance for a named policy. */
    public synchronized Decision acquire(
            RateLimitPolicy policy, String clientId, AbuseProtectionProperties.Limit limit) {
        long epochSecond = Instant.now(clock).getEpochSecond();
        long window = epochSecond / WINDOW_SECONDS;
        // All client counters belong to the same fixed window. Clear once at rollover,
        // rather than scanning every client on each successful request.
        if (clientWindow != window) {
            clientCounters.clear();
            clientWindow = window;
        }
        WindowCounter global = current(globalCounters, policy, window);
        int retryAfterSeconds = (int) (WINDOW_SECONDS - epochSecond % WINDOW_SECONDS);

        if (global.count >= limit.globalRequestsPerMinute()) {
            return new Decision(false, retryAfterSeconds);
        }

        WindowCounter client = current(clientCounters, new ClientKey(policy, clientId), window);
        if (client.count >= limit.clientRequestsPerMinute()) {
            return new Decision(false, retryAfterSeconds);
        }

        client.count++;
        global.count++;
        return new Decision(true, 0);
    }

    private <K> WindowCounter current(Map<K, WindowCounter> counters, K key, long currentWindow) {
        WindowCounter counter = counters.get(key);
        if (counter == null || counter.window != currentWindow) {
            counter = new WindowCounter(currentWindow);
            counters.put(key, counter);
        }
        return counter;
    }

    /** Result returned without exposing mutable counter state. */
    public record Decision(boolean allowed, int retryAfterSeconds) {}

    private record ClientKey(RateLimitPolicy policy, String clientId) {}

    private static final class WindowCounter {
        private final long window;
        private int count;

        private WindowCounter(long window) {
            this.window = window;
        }
    }
}
