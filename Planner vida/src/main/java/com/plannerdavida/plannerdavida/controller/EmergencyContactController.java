package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.EmergencyContactSettings;
import com.plannerdavida.plannerdavida.repository.EmergencyContactSettingsRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import com.plannerdavida.plannerdavida.service.WhatsAppCloudApiService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.Optional;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/emergency-contact")
public class EmergencyContactController {
    private static final Pattern E164_PHONE = Pattern.compile("^\\+[1-9]\\d{7,14}$");

    private final EmergencyContactSettingsRepository repository;
    private final UserService users;
    private final WhatsAppCloudApiService whatsapp;

    public EmergencyContactController(
            EmergencyContactSettingsRepository repository,
            UserService users,
            WhatsAppCloudApiService whatsapp
    ) {
        this.repository = repository;
        this.users = users;
        this.whatsapp = whatsapp;
    }

    @GetMapping
    public ContactResponse getSettings() {
        Long userId = users.defaultUser().getId();
        return repository.findByUserId(userId)
                .map(this::toResponse)
                .orElseGet(() -> new ContactResponse(
                        "",
                        "",
                        false,
                        false,
                        30,
                        60,
                        "",
                        whatsapp.isConfigured()
                ));
    }

    @PutMapping
    public ContactResponse saveSettings(@RequestBody ContactRequest request) {
        Long userId = users.defaultUser().getId();
        String name = request.contactName() == null ? "" : request.contactName().trim();
        String phone = normalizePhone(request.phoneE164());
        String timeZone = request.timeZone() == null ? "" : request.timeZone().trim();
        int medicationLateMinutes = request.medicationLateMinutes() == null
                ? 30
                : request.medicationLateMinutes();
        int urgentReminderMinutes = request.urgentReminderMinutes() == null
                ? 60
                : request.urgentReminderMinutes();

        if (name.length() > 120 || phone.length() > 16) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Contact details are too long");
        }
        if (!phone.isBlank() && !E164_PHONE.matcher(phone).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone must use international E.164 format");
        }
        if (request.enabled() && (name.isBlank() || phone.isBlank() || !request.consent())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A contact and consent are required to enable alerts");
        }
        if (medicationLateMinutes < 5 || medicationLateMinutes > 240
                || urgentReminderMinutes < 5 || urgentReminderMinutes > 1440) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Alert times are outside the allowed range");
        }
        if (timeZone.isBlank()) timeZone = "America/Sao_Paulo";
        try {
            ZoneId.of(timeZone);
        } catch (DateTimeException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid time zone");
        }

        EmergencyContactSettings settings = repository.findByUserId(userId)
                .orElseGet(() -> {
                    EmergencyContactSettings created = new EmergencyContactSettings();
                    created.setUserId(userId);
                    return created;
                });
        settings.setContactName(name);
        settings.setPhoneE164(phone);
        settings.setEnabled(request.enabled());
        settings.setConsent(request.consent());
        settings.setMedicationLateMinutes(medicationLateMinutes);
        settings.setUrgentReminderMinutes(urgentReminderMinutes);
        settings.setTimeZone(timeZone);
        return toResponse(repository.save(settings));
    }

    @DeleteMapping
    public ResponseEntity<Void> deleteSettings() {
        Long userId = users.defaultUser().getId();
        Optional<EmergencyContactSettings> settings = repository.findByUserId(userId);
        settings.ifPresent(repository::delete);
        return ResponseEntity.noContent().build();
    }

    private ContactResponse toResponse(EmergencyContactSettings settings) {
        return new ContactResponse(
                settings.getContactName(),
                settings.getPhoneE164(),
                settings.isEnabled(),
                settings.isConsent(),
                settings.getMedicationLateMinutes(),
                settings.getUrgentReminderMinutes(),
                settings.getTimeZone(),
                whatsapp.isConfigured()
        );
    }

    private static String normalizePhone(String phone) {
        if (phone == null) return "";
        return phone.trim().replaceAll("[\\s()\\-]", "");
    }

    public record ContactRequest(
            String contactName,
            String phoneE164,
            boolean enabled,
            boolean consent,
            Integer medicationLateMinutes,
            Integer urgentReminderMinutes,
            String timeZone
    ) {}

    public record ContactResponse(
            String contactName,
            String phoneE164,
            boolean enabled,
            boolean consent,
            int medicationLateMinutes,
            int urgentReminderMinutes,
            String timeZone,
            boolean whatsappConfigured
    ) {}
}
