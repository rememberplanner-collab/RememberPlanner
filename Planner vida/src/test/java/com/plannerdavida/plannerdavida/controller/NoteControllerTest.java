package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.Note;
import com.plannerdavida.plannerdavida.entity.NoteAudio;
import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.NoteAudioRepository;
import com.plannerdavida.plannerdavida.repository.NoteRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class NoteControllerTest {
    private final NoteRepository notes = mock(NoteRepository.class);
    private final NoteAudioRepository audios = mock(NoteAudioRepository.class);
    private final UserService users = mock(UserService.class);
    private final User currentUser = mock(User.class);
    private final NoteController controller = new NoteController(notes, audios, users);

    @BeforeEach
    void setUp() {
        when(users.defaultUser()).thenReturn(currentUser);
        when(currentUser.getId()).thenReturn(7L);
    }

    @Test
    void savesAudioForANoteOwnedByCurrentUser() throws Exception {
        when(notes.findByIdAndUserId(12L, 7L)).thenReturn(Optional.of(new Note()));
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "note.webm",
                "audio/webm;codecs=opus",
                new byte[]{1, 2, 3}
        );

        controller.saveAudio(12L, file);

        var saved = org.mockito.ArgumentCaptor.forClass(NoteAudio.class);
        verify(audios).save(saved.capture());
        assertEquals(12L, saved.getValue().getNoteId());
        assertEquals("audio/webm", saved.getValue().getContentType());
        assertEquals(3, saved.getValue().getSizeBytes());
        assertEquals(3, saved.getValue().getAudioData().length);
    }

    @Test
    void appendsAnotherAudioWithoutLookingUpOrReplacingExistingAudio() throws Exception {
        when(notes.findByIdAndUserId(12L, 7L)).thenReturn(Optional.of(new Note()));
        when(audios.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        MockMultipartFile first = new MockMultipartFile("file", "first.webm", "audio/webm", new byte[]{1});
        MockMultipartFile second = new MockMultipartFile("file", "second.webm", "audio/webm", new byte[]{2});

        controller.addAudio(12L, first);
        controller.addAudio(12L, second);

        var saved = org.mockito.ArgumentCaptor.forClass(NoteAudio.class);
        verify(audios, times(2)).save(saved.capture());
        verify(audios, never()).findFirstByNoteIdOrderByIdAsc(12L);
        assertEquals(1, saved.getAllValues().get(0).getAudioData()[0]);
        assertEquals(2, saved.getAllValues().get(1).getAudioData()[0]);
    }

    @Test
    void listsAllAudioAttachmentsForAnOwnedNote() {
        when(notes.findByIdAndUserId(12L, 7L)).thenReturn(Optional.of(new Note()));
        NoteAudio first = new NoteAudio();
        first.setId(21L);
        first.setNoteId(12L);
        first.setContentType("audio/webm");
        first.setSizeBytes(3);
        NoteAudio second = new NoteAudio();
        second.setId(22L);
        second.setNoteId(12L);
        second.setContentType("audio/ogg");
        second.setSizeBytes(5);
        when(audios.findAllByNoteIdOrderByIdAsc(12L)).thenReturn(List.of(first, second));

        var result = controller.listAudios(12L);

        assertEquals(List.of(21L, 22L), result.stream().map(NoteController.AudioInfo::id).toList());
    }

    @Test
    void deletesOnlyTheRequestedAudioFromAnOwnedNote() {
        when(notes.findByIdAndUserId(12L, 7L)).thenReturn(Optional.of(new Note()));
        NoteAudio audio = new NoteAudio();
        audio.setId(22L);
        audio.setNoteId(12L);
        when(audios.findByIdAndNoteId(22L, 12L)).thenReturn(Optional.of(audio));

        controller.deleteAudio(12L, 22L);

        verify(audios).delete(audio);
        verify(audios, never()).deleteAllByNoteId(12L);
    }

    @Test
    void rejectsAudioForANoteNotOwnedByCurrentUser() {
        when(notes.findByIdAndUserId(12L, 7L)).thenReturn(Optional.empty());
        MockMultipartFile file = new MockMultipartFile("file", "note.webm", "audio/webm", new byte[]{1});

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.saveAudio(12L, file)
        );

        assertEquals(404, exception.getStatusCode().value());
        verify(audios, never()).save(any());
    }

    @Test
    void rejectsUnsupportedAudioTypes() {
        when(notes.findByIdAndUserId(12L, 7L)).thenReturn(Optional.of(new Note()));
        MockMultipartFile file = new MockMultipartFile("file", "note.txt", "text/plain", new byte[]{1});

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.saveAudio(12L, file)
        );

        assertEquals(415, exception.getStatusCode().value());
        verify(audios, never()).save(any());
    }

    @Test
    void rejectsAudioLargerThanEightMegabytes() {
        when(notes.findByIdAndUserId(12L, 7L)).thenReturn(Optional.of(new Note()));
        MultipartFile file = mock(MultipartFile.class);
        when(file.isEmpty()).thenReturn(false);
        when(file.getSize()).thenReturn(8L * 1024 * 1024 + 1);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.saveAudio(12L, file)
        );

        assertEquals(413, exception.getStatusCode().value());
        verify(audios, never()).save(any());
    }
}
