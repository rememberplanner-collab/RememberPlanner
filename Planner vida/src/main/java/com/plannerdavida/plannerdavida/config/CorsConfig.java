package com.plannerdavida.plannerdavida.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {
    private static final String CLOUDFLARE_WORKERS_ORIGIN = "https://rememberplanner.rememberplanner.workers.dev";

    @Value("${app.cors.allowed-origins:http://localhost:4200,http://127.0.0.1:4200,https://rememberplanner.rememberplanner.workers.dev}")
    private String allowedOrigins;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = java.util.Arrays.stream(
                (allowedOrigins + "," + CLOUDFLARE_WORKERS_ORIGIN).split(","))
                .map(String::trim)
                .distinct()
                .toArray(String[]::new);

        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(false);
    }
}
