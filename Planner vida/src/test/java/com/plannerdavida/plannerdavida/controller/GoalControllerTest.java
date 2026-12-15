package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.Goal;
import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.GoalRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class GoalControllerTest {
    private final GoalRepository repository = mock(GoalRepository.class);
    private final UserService users = mock(UserService.class);
    private final User currentUser = mock(User.class);
    private final GoalController controller = new GoalController(repository, users);

    @BeforeEach
    void setUp() {
        when(users.defaultUser()).thenReturn(currentUser);
        when(currentUser.getId()).thenReturn(7L);
    }

    @Test
    void updateReturnsNotFoundWhenGoalDoesNotBelongToCurrentUser() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.update(42L, mock(Goal.class))
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(repository).findByIdAndUserId(42L, 7L);
        verify(repository, never()).save(any());
    }

    @Test
    void deleteReturnsNotFoundWhenGoalDoesNotBelongToCurrentUser() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.delete(42L)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(repository).findByIdAndUserId(42L, 7L);
        verify(repository, never()).delete(any(Goal.class));
    }
}
