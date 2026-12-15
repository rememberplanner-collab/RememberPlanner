package com.plannerdavida.plannerdavida.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Service
public class WhatsAppCloudApiService {
    private final String accessToken;
    private final String phoneNumberId;
    private final String templateName;
    private final String templateLanguage;
    private final String graphApiVersion;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public WhatsAppCloudApiService(
            @Value("${app.whatsapp.access-token:}") String accessToken,
            @Value("${app.whatsapp.phone-number-id:}") String phoneNumberId,
            @Value("${app.whatsapp.template-name:}") String templateName,
            @Value("${app.whatsapp.template-language:pt_BR}") String templateLanguage,
            @Value("${app.whatsapp.graph-api-version:}") String graphApiVersion,
            ObjectMapper objectMapper
    ) {
        this.accessToken = accessToken.trim();
        this.phoneNumberId = phoneNumberId.trim();
        this.templateName = templateName.trim();
        this.templateLanguage = templateLanguage.trim();
        this.graphApiVersion = graphApiVersion.trim();
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
    }

    public boolean isConfigured() {
        return !accessToken.isBlank()
                && !phoneNumberId.isBlank()
                && !templateName.isBlank()
                && !templateLanguage.isBlank()
                && graphApiVersion.matches("v\\d+\\.\\d+");
    }

    public void sendGenericTemplate(String phoneE164, String message) throws IOException, InterruptedException {
        if (!isConfigured()) {
            throw new IllegalStateException("WhatsApp Cloud API is not configured");
        }

        Map<String, Object> payload = Map.of(
                "messaging_product", "whatsapp",
                "to", phoneE164,
                "type", "template",
                "template", Map.of(
                        "name", templateName,
                        "language", Map.of("code", templateLanguage),
                        "components", List.of(Map.of(
                                "type", "body",
                                "parameters", List.of(Map.of("type", "text", "text", message))
                        ))
                )
        );

        String body;
        try {
            body = objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException error) {
            throw new IOException("Could not encode WhatsApp message", error);
        }

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://graph.facebook.com/" + graphApiVersion + "/" + phoneNumberId + "/messages"))
                .timeout(Duration.ofSeconds(10))
                .header("Authorization", "Bearer " + accessToken)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();

        HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IOException("WhatsApp Cloud API returned HTTP " + response.statusCode());
        }
    }
}
