package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.Goal;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface GoalRepository extends JpaRepository<Goal, Long> {
    Optional<Goal> findByIdAndUserId(Long id, Long userId);

    List<Goal> findByUserIdOrderByDueDateAsc(Long userId);
}
