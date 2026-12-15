package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.RecurringMagnet;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface RecurringMagnetRepository extends JpaRepository<RecurringMagnet, Long> {
    List<RecurringMagnet> findByUserIdOrderByIdAsc(Long userId);
    Optional<RecurringMagnet> findFirstByUserIdAndTitleIgnoreCase(Long userId, String title);
}
