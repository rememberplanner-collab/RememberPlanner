package com.plannerdavida.plannerdavida.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "emergency_contact_settings")
public class EmergencyContactSettings {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "contact_name", nullable = false, length = 120)
    private String contactName = "";

    @Column(name = "phone_e164", nullable = false, length = 16)
    private String phoneE164 = "";

    @Column(nullable = false)
    private boolean enabled;

    @Column(nullable = false)
    private boolean consent;

    @Column(name = "medication_late_minutes", nullable = false)
    private int medicationLateMinutes = 30;

    @Column(name = "urgent_reminder_minutes", nullable = false)
    private int urgentReminderMinutes = 60;

    @Column(name = "time_zone", nullable = false, length = 60)
    private String timeZone = "America/Sao_Paulo";

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getContactName() { return contactName; }
    public void setContactName(String contactName) { this.contactName = contactName; }
    public String getPhoneE164() { return phoneE164; }
    public void setPhoneE164(String phoneE164) { this.phoneE164 = phoneE164; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public boolean isConsent() { return consent; }
    public void setConsent(boolean consent) { this.consent = consent; }
    public int getMedicationLateMinutes() { return medicationLateMinutes; }
    public void setMedicationLateMinutes(int medicationLateMinutes) { this.medicationLateMinutes = medicationLateMinutes; }
    public int getUrgentReminderMinutes() { return urgentReminderMinutes; }
    public void setUrgentReminderMinutes(int urgentReminderMinutes) { this.urgentReminderMinutes = urgentReminderMinutes; }
    public String getTimeZone() { return timeZone; }
    public void setTimeZone(String timeZone) { this.timeZone = timeZone; }
}
