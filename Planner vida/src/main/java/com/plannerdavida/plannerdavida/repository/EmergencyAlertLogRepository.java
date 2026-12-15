package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.EmergencyAlertLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmergencyAlertLogRepository extends JpaRepository<EmergencyAlertLog, Long> {
    boolean existsByUserIdAndAlertKey(Long userId, String alertKey);
}
