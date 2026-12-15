package com.plannerdavida.plannerdavida.service;

import com.plannerdavida.plannerdavida.entity.AuthSession;
import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.AuthSessionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SessionServiceTest {
    @Mock
    private AuthSessionRepository repository;

    @InjectMocks
    private SessionService sessions;

    @Test
    void rememberMeStoresHashedTokenWithThirtyDayExpiry() {
        User user = mock(User.class);
        when(user.getId()).thenReturn(42L);
        when(repository.save(any(AuthSession.class))).thenAnswer(invocation -> invocation.getArgument(0));
        ArgumentCaptor<AuthSession> saved = ArgumentCaptor.forClass(AuthSession.class);

        String token = sessions.create(user, true);

        verify(repository).save(saved.capture());
        assertNotEquals(token, saved.getValue().getTokenHash());
        assertEquals(42L, saved.getValue().getUserId());
        assertTrue(saved.getValue().getExpiresAt().isAfter(Instant.now().plus(Duration.ofDays(29))));
        assertTrue(saved.getValue().getExpiresAt().isBefore(Instant.now().plus(Duration.ofDays(31))));
    }

    @Test
    void nonRememberedSessionExpiresWithinOneDay() {
        User user = mock(User.class);
        when(user.getId()).thenReturn(7L);
        when(repository.save(any(AuthSession.class))).thenAnswer(invocation -> invocation.getArgument(0));
        ArgumentCaptor<AuthSession> saved = ArgumentCaptor.forClass(AuthSession.class);

        sessions.create(user, false);

        verify(repository).save(saved.capture());
        assertTrue(saved.getValue().getExpiresAt().isAfter(Instant.now().plus(Duration.ofHours(23))));
        assertTrue(saved.getValue().getExpiresAt().isBefore(Instant.now().plus(Duration.ofHours(25))));
    }

    @Test
    void validateReturnsUserForLiveSessionAndDeletesExpiredSession() {
        AuthSession live = new AuthSession("hash", 9L, Instant.now().plusSeconds(60));
        when(repository.findById(anyString())).thenReturn(Optional.of(live));
        assertEquals(9L, sessions.validate("raw-token"));

        AuthSession expired = new AuthSession("expired", 9L, Instant.now().minusSeconds(1));
        when(repository.findById(anyString())).thenReturn(Optional.of(expired));
        assertNull(sessions.validate("expired-token"));
        verify(repository).delete(expired);
    }

    @Test
    void logoutDeletesSessionByHashedToken() {
        sessions.logout("raw-token");

        ArgumentCaptor<String> tokenHash = ArgumentCaptor.forClass(String.class);
        verify(repository).deleteById(tokenHash.capture());
        assertNotEquals("raw-token", tokenHash.getValue());
    }
}
