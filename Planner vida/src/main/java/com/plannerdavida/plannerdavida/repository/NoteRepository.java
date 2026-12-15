package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.Note;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.*;

public interface NoteRepository extends JpaRepository<Note, Long> {
    Optional<Note> findByIdAndUserId(Long id, Long userId);

    List<Note> findByUserIdOrderByUpdatedAtDesc(Long userId);
}
