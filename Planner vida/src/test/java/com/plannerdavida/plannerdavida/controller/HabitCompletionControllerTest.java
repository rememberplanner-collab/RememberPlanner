package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.HabitCompletionRepository;
import com.plannerdavida.plannerdavida.repository.HabitRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.junit.jupiter.api.Test;

import static org.mockito.Mockito.*;

class HabitCompletionControllerTest {
    @Test
    void clearAllCompletionsOnlyDeletesRowsForTheCurrentUser() {
        HabitRepository habits = mock(HabitRepository.class);
        HabitCompletionRepository completions = mock(HabitCompletionRepository.class);
        UserService users = mock(UserService.class);
        User currentUser = mock(User.class);
        when(users.defaultUser()).thenReturn(currentUser);
        when(currentUser.getId()).thenReturn(7L);
        when(completions.countByHabitUserId(7L)).thenReturn(1L);

        HabitCompletionController controller =
                new HabitCompletionController(habits, completions, users);

        controller.clearAllCompletions();

        verify(completions).countByHabitUserId(7L);
        verify(completions).deleteAllByHabitUserId(7L);
        verify(completions, never()).deleteAllInBatch();
    }
}
