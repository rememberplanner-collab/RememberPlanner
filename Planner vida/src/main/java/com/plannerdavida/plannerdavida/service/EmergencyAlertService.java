package com.plannerdavida.plannerdavida.service;

import com.plannerdavida.plannerdavida.entity.EmergencyAlertLog;
import com.plannerdavida.plannerdavida.entity.EmergencyContactSettings;
import com.plannerdavida.plannerdavida.entity.Medication;
import com.plannerdavida.plannerdavida.entity.PlannerEvent;
import com.plannerdavida.plannerdavida.repository.EmergencyAlertLogRepository;
import com.plannerdavida.plannerdavida.repository.EmergencyContactSettingsRepository;
import com.plannerdavida.plannerdavida.repository.MedicationRepository;
import com.plannerdavida.plannerdavida.repository.MedicationTakenRepository;
import com.plannerdavida.plannerdavida.repository.PlannerEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
public class EmergencyAlertService {
    private static final Logger logger = LoggerFactory.getLogger(EmergencyAlertService.class);
    private static final String MEDICATION_ALERT = "Uma dose programada ainda não foi confirmada.";
    private static final String EVENT_CREATED_ALERT = "Um compromisso importante foi adicionado.";
    private static final String EVENT_REMINDER_ALERT = "Há um compromisso importante se aproximando.";

    private final EmergencyContactSettingsRepository contacts;
    private final EmergencyAlertLogRepository alertLogs;
    private final MedicationRepository medications;
    private final MedicationTakenRepository medicationTaken;
    private final PlannerEventRepository events;
    private final WhatsAppCloudApiService whatsapp;
    private final Clock clock;

    public EmergencyAlertService(
            EmergencyContactSettingsRepository contacts,
            EmergencyAlertLogRepository alertLogs,
            MedicationRepository medications,
            MedicationTakenRepository medicationTaken,
            PlannerEventRepository events,
            WhatsAppCloudApiService whatsapp,
            Clock clock
    ) {
        this.contacts = contacts;
        this.alertLogs = alertLogs;
        this.medications = medications;
        this.medicationTaken = medicationTaken;
        this.events = events;
        this.whatsapp = whatsapp;
        this.clock = clock;
    }

    public void urgentEventCreated(PlannerEvent event) {
        if (event.getId() == null || event.getUser() == null || event.getUser().getId() == null) return;
        contacts.findByUserId(event.getUser().getId())
                .ifPresent(contact -> sendOnce(
                        contact,
                        "event-created:" + event.getId(),
                        EVENT_CREATED_ALERT,
                        "urgent event created"
                ));
    }

    @Scheduled(fixedDelayString = "${app.whatsapp.alert-scan-interval-ms:60000}")
    public void scanScheduledAlerts() {
        if (!whatsapp.isConfigured()) return;

        for (EmergencyContactSettings contact : contacts.findByEnabledTrueAndConsentTrue()) {
            ZoneId zone;
            try {
                zone = ZoneId.of(contact.getTimeZone());
            } catch (DateTimeException error) {
                logger.error("Skipping emergency alerts for user {} due to invalid time zone", contact.getUserId(), error);
                continue;
            }

            LocalDateTime now = LocalDateTime.now(clock.withZone(zone));
            checkLateMedications(contact, now);
            checkUrgentEvents(contact, now);
        }
    }

    private void checkLateMedications(EmergencyContactSettings contact, LocalDateTime now) {
        Long userId = contact.getUserId();
        LocalDate today = now.toLocalDate();

        for (Medication medication : medications.findByUserIdAndActiveTrueOrderByTimeAsc(userId)) {
            if (medication.getTime() == null
                    || (medication.getStartDate() != null && today.isBefore(medication.getStartDate()))
                    || (medication.getEndDate() != null && today.isAfter(medication.getEndDate()))
                    || medicationTaken.findByMedicationIdAndTakenDateAndMedicationUserId(
                            medication.getId(), today, userId
                    ).isPresent()) {
                continue;
            }

            LocalDateTime lateAt = today.atTime(medication.getTime())
                    .plusMinutes(contact.getMedicationLateMinutes());
            if (!now.isBefore(lateAt)) {
                sendOnce(
                        contact,
                        "medication-late:" + medication.getId() + ":" + today,
                        MEDICATION_ALERT,
                        "medication late"
                );
            }
        }
    }

    private void checkUrgentEvents(EmergencyContactSettings contact, LocalDateTime now) {
        LocalDate today = now.toLocalDate();
        for (int dayOffset = 0; dayOffset <= 1; dayOffset++) {
            LocalDate eventDate = today.plusDays(dayOffset);
            for (PlannerEvent event : events.findByUserIdAndEventDateAndUrgency(
                    contact.getUserId(), eventDate, "no-delay"
            )) {
                if (event.isCompleted() || event.getStartTime() == null) continue;

                LocalDateTime startsAt = eventDate.atTime(event.getStartTime());
                LocalDateTime reminderAt = startsAt.minusMinutes(contact.getUrgentReminderMinutes());
                if (!now.isBefore(reminderAt)
                        && now.isBefore(reminderAt.plusMinutes(2))
                        && now.isBefore(startsAt)) {
                    sendOnce(
                            contact,
                            "event-reminder:" + event.getId() + ":" + eventDate + ":" + event.getStartTime(),
                            EVENT_REMINDER_ALERT,
                            "urgent event reminder"
                    );
                }
            }
        }
    }

    private void sendOnce(
            EmergencyContactSettings contact,
            String alertKey,
            String message,
            String alertType
    ) {
        if (!whatsapp.isConfigured()
                || !contact.isEnabled()
                || !contact.isConsent()
                || contact.getPhoneE164().isBlank()
                || alertLogs.existsByUserIdAndAlertKey(contact.getUserId(), alertKey)) {
            return;
        }

        try {
            whatsapp.sendGenericTemplate(contact.getPhoneE164(), message);
            EmergencyAlertLog log = new EmergencyAlertLog();
            log.setUserId(contact.getUserId());
            log.setAlertKey(alertKey);
            log.setSentAt(clock.instant());
            alertLogs.save(log);
        } catch (IOException error) {
            logger.error("Could not send {} WhatsApp alert for user {}", alertType, contact.getUserId(), error);
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            logger.error("Interrupted while sending {} WhatsApp alert for user {}", alertType, contact.getUserId(), error);
        }
    }
}
