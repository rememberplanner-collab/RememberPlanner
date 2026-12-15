package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.MoodEntry;
import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.MoodEntryRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class MoodControllerTest {
    private final MoodEntryRepository moods = mock(MoodEntryRepository.class);
    private final UserService users = mock(UserService.class);
    private final User user = mock(User.class);
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-14T15:00:00Z"), ZoneOffset.UTC);
    private final MoodController controller = new MoodController(moods, users, clock);

    @Test
    void createsMoodForTheAuthenticatedUser() {
        when(user.getId()).thenReturn(42L);
        when(users.defaultUser()).thenReturn(user);
        when(moods.findByUserIdAndClientId(42L, "entry-1")).thenReturn(Optional.empty());
        when(moods.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        MoodController.MoodResponse response = controller.create(
                new MoodController.MoodRequest("happy", "entry-1", null)
        );

        assertEquals("happy", response.mood());
        assertEquals(clock.instant(), response.recordedAt());
        var saved = org.mockito.ArgumentCaptor.forClass(MoodEntry.class);
        verify(moods).save(saved.capture());
        assertEquals(42L, saved.getValue().getUserId());
    }

    @Test
    void returnsAnExistingEntryForAnIdempotentRetry() {
        when(user.getId()).thenReturn(42L);
        when(users.defaultUser()).thenReturn(user);
        MoodEntry existing = new MoodEntry();
        existing.setMood("fatigued");
        existing.setRecordedAt(clock.instant());
        when(moods.findByUserIdAndClientId(42L, "legacy-2026-12-14"))
                .thenReturn(Optional.of(existing));

        MoodController.MoodResponse response = controller.create(
                new MoodController.MoodRequest("happy", "legacy-2026-12-14", null)
        );

        assertEquals("fatigued", response.mood());
        verify(moods, never()).save(any());
    }

    @Test
    void updatesOnlyAnEntryOwnedByTheAuthenticatedUser() {
        when(user.getId()).thenReturn(42L);
        when(users.defaultUser()).thenReturn(user);
        MoodEntry existing = new MoodEntry();
        existing.setUserId(42L);
        existing.setMood("happy");
        existing.setRecordedAt(clock.instant());
        when(moods.findByIdAndUserId(7L, 42L)).thenReturn(Optional.of(existing));
        when(moods.save(existing)).thenReturn(existing);

        MoodController.MoodResponse response = controller.update(
                7L,
                new MoodController.MoodUpdateRequest("fatigued")
        );

        assertEquals("fatigued", response.mood());
        verify(moods).findByIdAndUserId(7L, 42L);
    }

    @Test
    void rejectsUnsupportedMoodValues() {
        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(new MoodController.MoodRequest("confused", "entry-2", null))
        );
        ResponseStatusException missingMood = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(new MoodController.MoodRequest(null, "entry-3", null))
        );

        assertEquals(400, error.getStatusCode().value());
        assertEquals(400, missingMood.getStatusCode().value());
        verifyNoInteractions(moods, users);
    }
}
