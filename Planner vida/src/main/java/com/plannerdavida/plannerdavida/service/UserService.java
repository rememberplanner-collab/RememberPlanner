package com.plannerdavida.plannerdavida.service;

import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.security.SecureRandom;
import java.util.Base64;

@Service
public class UserService {
    private static final int ITERATIONS = 120_000;
    private static final int KEY_LENGTH = 256;

    private final UserRepository repository;
    private final SessionService sessions;

    public UserService(UserRepository repository, SessionService sessions) {
        this.repository = repository;
        this.sessions = sessions;
    }

    public User defaultUser() {
        Long currentUserId = sessions.currentUserId();
        if (currentUserId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return repository.findById(currentUserId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.UNAUTHORIZED)
        );
    }

    public AuthenticationResult authenticate(String email, String password) {
        if (email == null || email.isBlank()) return AuthenticationResult.USER_NOT_FOUND;
        if (password == null) return AuthenticationResult.INVALID_PASSWORD;

        User user = repository.findFirstByEmailIgnoreCase(email.trim()).orElse(null);
        if (user == null) return AuthenticationResult.USER_NOT_FOUND;

        if (user.getPasswordHash() == null || user.getPasswordHash().isBlank()) {
            return AuthenticationResult.INVALID_PASSWORD;
        }

        return verifyPassword(password, user.getPasswordHash())
                ? AuthenticationResult.SUCCESS
                : AuthenticationResult.INVALID_PASSWORD;
    }

    public enum AuthenticationResult { SUCCESS, USER_NOT_FOUND, INVALID_PASSWORD }

    public User findByEmail(String email) {
        if (email == null || email.isBlank()) return null;
        return repository.findFirstByEmailIgnoreCase(email.trim()).orElse(null);
    }

    public User register(String name, String email, String password) {
        String cleanName = name == null ? "" : name.trim();
        String cleanEmail = email == null ? "" : email.trim().toLowerCase();
        String cleanPassword = password == null ? "" : password;

        if (cleanName.length() < 2) throw new IllegalArgumentException("INVALID_NAME");
        if (!cleanEmail.contains("@") || cleanEmail.length() > 180) throw new IllegalArgumentException("INVALID_EMAIL");
        if (cleanPassword.length() < 6) throw new IllegalArgumentException("WEAK_PASSWORD");

        if (repository.findFirstByEmailIgnoreCase(cleanEmail).isPresent()) {
            throw new IllegalArgumentException("EMAIL_ALREADY_EXISTS");
        }

        User user = new User(cleanName, cleanEmail);
        user.setPasswordHash(hashPassword(cleanPassword));
        user.setEmailVerified(false);
        user.setWelcomeEmailSent(false);
        return repository.save(user);
    }

    public GoogleUserResult findOrCreateGoogleUser(String name, String email, String googleSubject) {
        User user = repository.findFirstByGoogleSubject(googleSubject).orElse(null);
        boolean created = false;

        if (user == null) {
            user = repository.findFirstByEmailIgnoreCase(email.trim()).orElse(null);
        }

        if (user == null) {
            user = new User(
                    (name == null || name.isBlank()) ? "Usuária Google" : name.trim(),
                    email.trim().toLowerCase()
            );
            // Primeiro cadastro Google ainda precisa confirmar o e-mail
            // com o código enviado pela Rê.Member.
            user.setEmailVerified(false);
            user.setWelcomeEmailSent(false);
            created = true;
        }

        user.setGoogleSubject(googleSubject);

        if (!user.isEmailVerified()) {
            user.setEmailVerificationTokenHash(null);
            user.setEmailVerificationCodeHash(null);
            user.setEmailVerificationExpiresAt(null);
            user.setEmailVerificationAttempts(0);
            user.setEmailVerificationLastSentAt(null);
        }

        if (user.getName() == null || user.getName().isBlank()) {
            user.setName(name == null || name.isBlank() ? "Usuária Google" : name.trim());
        }

        return new GoogleUserResult(repository.save(user), created);
    }

    public record GoogleUserResult(User user, boolean created) {}

    public void markWelcomeEmailSent(User user) {
        user.setWelcomeEmailSent(true);
        repository.save(user);
    }

    public User findById(Long id) {
        return repository.findById(id).orElse(null);
    }

    public String hashPassword(String password) {
        try {
            byte[] salt = new byte[16];
            new SecureRandom().nextBytes(salt);

            PBEKeySpec spec = new PBEKeySpec(
                    password.toCharArray(),
                    salt,
                    ITERATIONS,
                    KEY_LENGTH
            );

            byte[] hash = SecretKeyFactory
                    .getInstance("PBKDF2WithHmacSHA256")
                    .generateSecret(spec)
                    .getEncoded();

            return ITERATIONS + "$"
                    + Base64.getEncoder().encodeToString(salt) + "$"
                    + Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            throw new IllegalStateException("Não foi possível proteger a senha.", e);
        }
    }

    private boolean verifyPassword(String password, String stored) {
        try {
            String[] parts = stored.split("\\$");
            if (parts.length != 3) return false;

            int iterations = Integer.parseInt(parts[0]);
            byte[] salt = Base64.getDecoder().decode(parts[1]);
            byte[] expected = Base64.getDecoder().decode(parts[2]);

            PBEKeySpec spec = new PBEKeySpec(
                    password.toCharArray(),
                    salt,
                    iterations,
                    expected.length * 8
            );

            byte[] actual = SecretKeyFactory
                    .getInstance("PBKDF2WithHmacSHA256")
                    .generateSecret(spec)
                    .getEncoded();

            if (actual.length != expected.length) return false;

            int diff = 0;
            for (int i = 0; i < actual.length; i++) {
                diff |= actual[i] ^ expected[i];
            }

            return diff == 0;
        } catch (Exception e) {
            return false;
        }
    }
}
