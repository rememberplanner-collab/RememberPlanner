package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.Medication;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface MedicationRepository extends JpaRepository<Medication, Long> {
    Optional<Medication> findByIdAndUserId(Long id, Long userId);

    List<Medication> findByUserIdAndActiveTrueOrderByTimeAsc(Long userId);
}
