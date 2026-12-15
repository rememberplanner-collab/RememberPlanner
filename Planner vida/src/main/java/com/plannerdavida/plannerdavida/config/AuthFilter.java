package com.plannerdavida.plannerdavida.config;

import com.plannerdavida.plannerdavida.service.AuthService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;

@Component
public class AuthFilter extends OncePerRequestFilter {
    private static final String CLOUDFLARE_WORKERS_ORIGIN = "https://rememberplanner.rememberplanner.workers.dev";

    private final AuthService auth;
    private final String allowedOrigins;

    public AuthFilter(
            AuthService auth,
            @Value("${app.cors.allowed-origins:http://localhost:4200,http://127.0.0.1:4200,https://rememberplanner.rememberplanner.workers.dev}") String allowedOrigins
    ) {
        this.auth = auth;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return "OPTIONS".equalsIgnoreCase(request.getMethod())
            || path.equals("/api/auth/login")
            || path.equals("/api/auth/register")
            || path.equals("/api/auth/google")
            || path.equals("/api/auth/google/config")
            || path.equals("/api/auth/email/verify")
            || path.equals("/api/auth/email/resend")
            || path.equals("/api/auth/logout");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String origin = request.getHeader("Origin");
        if (origin != null && isAllowedOrigin(origin)) {
            response.setHeader("Access-Control-Allow-Origin", origin);
            response.addHeader("Vary", "Origin");
        }

        String authorization = request.getHeader("Authorization");
        String token = authorization != null && authorization.startsWith("Bearer ")
                ? authorization.substring(7).trim() : null;

        if (auth.validate(token) == null) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"authenticated\":false,\"message\":\"Sessão inválida ou expirada.\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean isAllowedOrigin(String origin) {
        if (CLOUDFLARE_WORKERS_ORIGIN.equals(origin)) {
            return true;
        }

        return Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .anyMatch(origin::equals);
    }
}
