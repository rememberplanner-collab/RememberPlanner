package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.MoodEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MoodEntryRepository extends JpaRepository<MoodEntry, Long> {
    List<MoodEntry> findByUserIdOrderByRecordedAtDesc(Long userId);
    Optional<MoodEntry> findByIdAndUserId(Long id, Long userId);
    Optional<MoodEntry> findByUserIdAndClientId(Long userId, String clientId);
}
