package pl.brokenranks.tool.broken_ranks_tool.core.config;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.MDC;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.PermissionsPolicyHeaderWriter;
import org.springframework.security.web.util.matcher.AnyRequestMatcher;
import pl.brokenranks.tool.broken_ranks_tool.core.web.error.ApiError;
import pl.brokenranks.tool.broken_ranks_tool.core.web.error.ApiErrorCode;
import pl.brokenranks.tool.broken_ranks_tool.core.web.filter.RequestTracingFilter;
import tools.jackson.databind.ObjectMapper;

/** Security policy for the public, same-origin SPA and API. */
@Configuration
public class SecurityConfig {

    private static final String CONTENT_SECURITY_POLICY =
            "default-src 'self'; img-src 'self' data:; style-src 'self'; "
                    + "style-src-elem 'self'; style-src-attr 'unsafe-inline'; "
                    + "script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; "
                    + "frame-ancestors 'none'";

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, ObjectMapper objectMapper)
            throws Exception {
        // Public calculation endpoints do not use browser credentials. Keep CSRF enabled
        // by default so future authenticated routes do not inherit a blanket exemption.
        return http.csrf(
                        csrf ->
                                csrf.ignoringRequestMatchers(
                                        "/api/calculator/calculate",
                                        "/api/calculator/maximize-levels",
                                        "/api/optimizer/drifs",
                                        "/api/progression-path/plan",
                                        "/api/optimizer/advisor/*/cancel"))
                .cors(cors -> cors.disable())
                .httpBasic(httpBasic -> httpBasic.disable())
                .formLogin(formLogin -> formLogin.disable())
                .logout(logout -> logout.disable())
                .requestCache(requestCache -> requestCache.disable())
                .sessionManagement(
                        session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(
                        requests ->
                                requests.requestMatchers(
                                                HttpMethod.GET,
                                                "/actuator/health/readiness",
                                                "/actuator/health/liveness")
                                        .permitAll()
                                        .requestMatchers("/actuator/**")
                                        .denyAll()
                                        .requestMatchers(HttpMethod.GET, "/**")
                                        .permitAll()
                                        .requestMatchers(
                                                HttpMethod.POST,
                                                "/api/calculator/calculate",
                                                "/api/calculator/maximize-levels",
                                                "/api/optimizer/drifs",
                                                "/api/progression-path/plan",
                                                "/api/optimizer/advisor/*/cancel")
                                        .permitAll()
                                        .anyRequest()
                                        .denyAll())
                .exceptionHandling(
                        exceptions ->
                                exceptions
                                        .authenticationEntryPoint(
                                                (request, response, exception) ->
                                                        writeForbidden(response, objectMapper))
                                        .accessDeniedHandler(
                                                (request, response, exception) ->
                                                        writeForbidden(response, objectMapper)))
                .headers(
                        headers -> {
                            headers.contentSecurityPolicy(
                                    policy -> policy.policyDirectives(CONTENT_SECURITY_POLICY));
                            headers.referrerPolicy(
                                    policy ->
                                            policy.policy(
                                                    org.springframework.security.web.header.writers
                                                            .ReferrerPolicyHeaderWriter
                                                            .ReferrerPolicy.NO_REFERRER));
                            headers.addHeaderWriter(
                                    new PermissionsPolicyHeaderWriter(
                                            "camera=(), microphone=(), geolocation=()"));
                            headers.frameOptions(frame -> frame.deny());
                            headers.httpStrictTransportSecurity(
                                    hsts ->
                                            hsts.includeSubDomains(true)
                                                    .requestMatcher(AnyRequestMatcher.INSTANCE));
                        })
                .build();
    }

    private void writeForbidden(HttpServletResponse response, ObjectMapper objectMapper)
            throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(
                response.getOutputStream(),
                new ApiError(
                        ApiErrorCode.FORBIDDEN,
                        "Dostęp do zasobu jest zabroniony.",
                        MDC.get(RequestTracingFilter.REQUEST_ID)));
    }
}
