package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.PlannerEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface PlannerEventRepository extends JpaRepository<PlannerEvent, Long> {
    Optional<PlannerEvent> findByIdAndUserId(Long id, Long userId);

    List<PlannerEvent> findByUserIdAndEventDateOrderByStartTimeAsc(Long userId, LocalDate date);
    List<PlannerEvent> findByUserIdAndEventDateBetweenOrderByEventDateAscStartTimeAsc(Long userId, LocalDate start, LocalDate end);
    List<PlannerEvent> findByUserIdAndEventDateAndUrgency(Long userId, LocalDate date, String urgency);
}
