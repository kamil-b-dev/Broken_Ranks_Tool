package pl.brokenranks.tool.broken_ranks_tool.catalog.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import java.util.ArrayList;
import java.util.concurrent.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import pl.brokenranks.tool.broken_ranks_tool.catalog.service.InitialDataService;
import pl.brokenranks.tool.broken_ranks_tool.core.config.CacheConfig;

@SpringJUnitConfig(InitialDataCacheTests.Config.class)
class InitialDataCacheTests {
    @Configuration(proxyBeanMethods = false)
    @Import(CacheConfig.class)
    static class Config {
        @Bean
        CacheManager cacheManager() {
            return new ConcurrentMapCacheManager();
        }

        @Bean
        InitialDataService initialDataService() {
            return mock(InitialDataService.class);
        }

        @Bean
        InitialDataController controller(InitialDataService service) {
            return new InitialDataController(service);
        }
    }

    @Autowired private InitialDataController controller;
    @Autowired private InitialDataService service;
    @Autowired private CacheManager caches;

    @BeforeEach
    void clearCache() {
        caches.getCache("initialData").clear();
        reset(service);
    }

    @Test
    void retriesAfterACatalogLoadFailure() {
        when(service.getInitialData())
                .thenThrow(new IllegalStateException("Catalog unavailable"))
                .thenReturn(null);
        org.assertj.core.api.Assertions.assertThatThrownBy(controller::getInitialData)
                .isInstanceOf(RuntimeException.class);
        assertThat(controller.getInitialData().getStatusCode().value()).isEqualTo(200);
        verify(service, times(2)).getInitialData();
    }

    @Test
    void concurrentColdRequestsShareOneCatalogLoad() throws Exception {
        int requests = 12;
        var ready = new CountDownLatch(requests);
        var start = new CountDownLatch(1);
        var entered = new CountDownLatch(1);
        var allEntered = new CountDownLatch(requests);
        var release = new CountDownLatch(1);
        when(service.getInitialData())
                .thenAnswer(
                        invocation -> {
                            entered.countDown();
                            allEntered.countDown();
                            if (!release.await(5, TimeUnit.SECONDS))
                                throw new IllegalStateException("Timed out waiting for test.");
                            return null;
                        });
        try (var workers = Executors.newFixedThreadPool(requests)) {
            var results = new ArrayList<Future<Integer>>();
            for (int i = 0; i < requests; i++) {
                results.add(
                        workers.submit(
                                () -> {
                                    ready.countDown();
                                    start.await();
                                    return controller.getInitialData().getStatusCode().value();
                                }));
            }
            try {
                assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
                start.countDown();
                assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();
                // Other callers should wait for the first cache load, not start their own.
                assertThat(allEntered.await(200, TimeUnit.MILLISECONDS)).isFalse();
            } finally {
                start.countDown();
                release.countDown();
            }
            for (var result : results) assertThat(result.get(5, TimeUnit.SECONDS)).isEqualTo(200);
        }
        verify(service, times(1)).getInitialData();
    }
}
