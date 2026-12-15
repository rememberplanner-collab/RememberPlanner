package com.plannerdavida.plannerdavida.service;

import com.plannerdavida.plannerdavida.entity.AuthSession;
import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.AuthSessionRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class SessionService {
    private static final Duration SESSION_TTL = Duration.ofHours(24);
    private static final Duration REMEMBERED_SESSION_TTL = Duration.ofDays(30);

    private final AuthSessionRepository sessions;

    public SessionService(AuthSessionRepository sessions) {
        this.sessions = sessions;
    }

    public String create(User user, boolean rememberMe) {
        String token = UUID.randomUUID().toString();
        Instant now = Instant.now();
        sessions.deleteByExpiresAtBefore(now);
        Duration ttl = rememberMe ? REMEMBERED_SESSION_TTL : SESSION_TTL;
        sessions.save(new AuthSession(hash(token), user.getId(), now.plus(ttl)));
        return token;
    }

    public Long validate(String token) {
        if (token == null || token.isBlank()) return null;
        AuthSession session = sessions.findById(hash(token)).orElse(null);
        if (session == null) return null;
        if (!session.getExpiresAt().isAfter(Instant.now())) {
            sessions.delete(session);
            return null;
        }
        return session.getUserId();
    }

    public void logout(String token) {
        if (token != null && !token.isBlank()) {
            sessions.deleteById(hash(token));
        }
    }

    public Long currentUserId() {
        ServletRequestAttributes attrs =
                (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();

        if (attrs == null) return null;

        HttpServletRequest request = attrs.getRequest();
        String authorization = request.getHeader("Authorization");

        if (authorization == null || !authorization.startsWith("Bearer ")) return null;
        return validate(authorization.substring(7).trim());
    }

    private String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }
}
