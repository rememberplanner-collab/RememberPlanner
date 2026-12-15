package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.Priority;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface PriorityRepository extends JpaRepository<Priority, Long> {
    Optional<Priority> findByIdAndUserId(Long id, Long userId);

    List<Priority> findByUserIdAndPriorityDateOrderByIdAsc(Long userId, LocalDate date);
}
