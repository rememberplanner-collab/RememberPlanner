package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.EmergencyContactSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EmergencyContactSettingsRepository extends JpaRepository<EmergencyContactSettings, Long> {
    Optional<EmergencyContactSettings> findByUserId(Long userId);
    List<EmergencyContactSettings> findByEnabledTrueAndConsentTrue();
}
