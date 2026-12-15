package com.plannerdavida.plannerdavida.service;

import com.plannerdavida.plannerdavida.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class UserServiceTest {
    private final UserRepository repository = mock(UserRepository.class);
    private final SessionService sessions = mock(SessionService.class);
    private final UserService service = new UserService(repository, sessions);

    @Test
    void defaultUserRejectsRequestsWithoutASession() {
        when(sessions.currentUserId()).thenReturn(null);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                service::defaultUser
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(repository);
    }

    @Test
    void defaultUserRejectsSessionsForUsersThatNoLongerExist() {
        when(sessions.currentUserId()).thenReturn(42L);
        when(repository.findById(42L)).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                service::defaultUser
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verify(repository, never()).findFirstByEmailIgnoreCase(anyString());
    }
}
