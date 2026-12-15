package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.DailyGoal;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface DailyGoalRepository extends JpaRepository<DailyGoal, Long> {
    Optional<DailyGoal> findByIdAndUserId(Long id, Long userId);

    List<DailyGoal> findByUserIdAndGoalDateOrderByIdAsc(Long userId, LocalDate date);
}
