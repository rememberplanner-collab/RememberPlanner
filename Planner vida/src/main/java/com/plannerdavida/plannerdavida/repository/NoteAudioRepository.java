package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.NoteAudio;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NoteAudioRepository extends JpaRepository<NoteAudio, Long> {
    List<NoteAudio> findAllByNoteIdOrderByIdAsc(Long noteId);
    Optional<NoteAudio> findByIdAndNoteId(Long id, Long noteId);
    Optional<NoteAudio> findFirstByNoteIdOrderByIdAsc(Long noteId);
    void deleteAllByNoteId(Long noteId);
}
