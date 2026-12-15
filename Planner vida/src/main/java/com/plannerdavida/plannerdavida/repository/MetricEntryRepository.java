package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.MetricEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface MetricEntryRepository extends JpaRepository<MetricEntry, Long> {
    Optional<MetricEntry> findByIdAndUserId(Long id, Long userId);

    List<MetricEntry> findByUserIdAndEntryDate(Long userId, LocalDate date);
}
