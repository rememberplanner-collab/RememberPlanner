package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.Reminder;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface ReminderRepository extends JpaRepository<Reminder, Long> {
    Optional<Reminder> findByIdAndUserId(Long id, Long userId);

    List<Reminder> findByUserIdAndReminderDateGreaterThanEqualOrderByReminderDateAscReminderTimeAsc(Long userId, LocalDate date);
}
