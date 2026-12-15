package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.EmergencyContactSettings;
import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.EmergencyContactSettingsRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import com.plannerdavida.plannerdavida.service.WhatsAppCloudApiService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class EmergencyContactControllerTest {
    private final EmergencyContactSettingsRepository settings = mock(EmergencyContactSettingsRepository.class);
    private final UserService users = mock(UserService.class);
    private final WhatsAppCloudApiService whatsapp = mock(WhatsAppCloudApiService.class);
    private final User currentUser = mock(User.class);
    private final EmergencyContactController controller =
            new EmergencyContactController(settings, users, whatsapp);

    @BeforeEach
    void setUp() {
        when(users.defaultUser()).thenReturn(currentUser);
        when(currentUser.getId()).thenReturn(9L);
    }

    @Test
    void returnsSafeDefaultsWhenTheUserHasNoEmergencyContact() {
        when(settings.findByUserId(9L)).thenReturn(Optional.empty());
        when(whatsapp.isConfigured()).thenReturn(false);

        var response = controller.getSettings();

        assertEquals(30, response.medicationLateMinutes());
        assertEquals(60, response.urgentReminderMinutes());
        assertEquals(false, response.enabled());
        assertEquals(false, response.whatsappConfigured());
    }

    @Test
    void requiresConsentBeforeEnablingAutomaticAlerts() {
        var request = new EmergencyContactController.ContactRequest(
                "Contato", "+5511999999999", true, false, 30, 60, "America/Sao_Paulo"
        );

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> controller.saveSettings(request)
        );

        assertEquals(400, error.getStatusCode().value());
        verify(settings, never()).save(any(EmergencyContactSettings.class));
    }

    @Test
    void normalizesInternationalPhoneBeforeSaving() {
        when(settings.findByUserId(9L)).thenReturn(Optional.empty());
        when(settings.save(any(EmergencyContactSettings.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(whatsapp.isConfigured()).thenReturn(false);
        var request = new EmergencyContactController.ContactRequest(
                "Contato", "+55 (11) 99999-9999", false, false, 30, 60, "America/Sao_Paulo"
        );

        controller.saveSettings(request);

        var saved = org.mockito.ArgumentCaptor.forClass(EmergencyContactSettings.class);
        verify(settings).save(saved.capture());
        assertEquals("+5511999999999", saved.getValue().getPhoneE164());
    }
}
