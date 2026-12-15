package com.plannerdavida.plannerdavida.service;

import com.plannerdavida.plannerdavida.entity.User;
import com.plannerdavida.plannerdavida.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class EmailVerificationService {
    private static final int CODE_LENGTH = 6;
    private static final int MAX_ATTEMPTS = 5;
    private static final int EXPIRATION_MINUTES = 10;
    private static final int RESEND_COOLDOWN_SECONDS = 60;

    private final UserRepository repository;
    private final EmailService emailService;
    private final SecureRandom random = new SecureRandom();

    public EmailVerificationService(UserRepository repository, EmailService emailService) {
        this.repository = repository;
        this.emailService = emailService;
    }

    public Issue issue(User user) {
        LocalDateTime now = LocalDateTime.now();
        String token = UUID.randomUUID().toString() + UUID.randomUUID();
        String code = String.format("%0" + CODE_LENGTH + "d", random.nextInt(1_000_000));

        user.setEmailVerificationTokenHash(hash(token));
        user.setEmailVerificationCodeHash(hash(code));
        user.setEmailVerificationExpiresAt(now.plusMinutes(EXPIRATION_MINUTES));
        user.setEmailVerificationAttempts(0);
        repository.save(user);

        boolean sent = emailService.sendVerificationCode(user.getName(), user.getEmail(), code);

        if (sent) {
            user.setEmailVerificationLastSentAt(now);
            repository.save(user);
            return new Issue(true, token, 0, "VERIFICATION_REQUIRED", user.getEmail());
        }

        return new Issue(false, null, 0, "EMAIL_SEND_FAILED", user.getEmail());
    }

    public Issue resend(String token) {
        User user = findByToken(token);
        if (user == null) {
            return new Issue(false, null, 0, "INVALID_VERIFICATION_TOKEN", null);
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime lastSent = user.getEmailVerificationLastSentAt();
        if (lastSent != null) {
            long elapsed = Duration.between(lastSent, now).getSeconds();
            if (elapsed < RESEND_COOLDOWN_SECONDS) {
                return new Issue(false, token, RESEND_COOLDOWN_SECONDS - elapsed,
                        "RESEND_TOO_SOON", user.getEmail());
            }
        }

        return issue(user);
    }

    public VerificationResult verify(String token, String code) {
        if (token == null || token.isBlank() || code == null || !code.matches("\\d{6}")) {
            return VerificationResult.invalid("INVALID_VERIFICATION_CODE");
        }

        User user = findByToken(token);
        if (user == null) {
            return VerificationResult.invalid("INVALID_VERIFICATION_TOKEN");
        }

        LocalDateTime expiresAt = user.getEmailVerificationExpiresAt();
        if (expiresAt == null || expiresAt.isBefore(LocalDateTime.now())) {
            return VerificationResult.invalid("VERIFICATION_CODE_EXPIRED");
        }

        if (user.getEmailVerificationAttempts() >= MAX_ATTEMPTS) {
            return VerificationResult.invalid("VERIFICATION_ATTEMPTS_EXCEEDED");
        }

        if (!constantTimeEquals(user.getEmailVerificationCodeHash(), hash(code))) {
            user.setEmailVerificationAttempts(user.getEmailVerificationAttempts() + 1);
            repository.save(user);
            return VerificationResult.invalid("INVALID_VERIFICATION_CODE");
        }

        user.setEmailVerified(true);
        user.setEmailVerificationTokenHash(null);
        user.setEmailVerificationCodeHash(null);
        user.setEmailVerificationExpiresAt(null);
        user.setEmailVerificationAttempts(0);
        user.setEmailVerificationLastSentAt(null);
        repository.save(user);

        boolean welcomeSent = user.isWelcomeEmailSent();
        if (!welcomeSent) {
            welcomeSent = emailService.sendWelcomeEmail(user.getName(), user.getEmail());
            if (welcomeSent) {
                user.setWelcomeEmailSent(true);
                repository.save(user);
            }
        }

        return VerificationResult.success(user, welcomeSent);
    }

    private User findByToken(String token) {
        if (token == null || token.isBlank()) return null;
        return repository.findFirstByEmailVerificationTokenHash(hash(token)).orElse(null);
    }

    private String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("Não foi possível proteger a verificação de e-mail.", ex);
        }
    }

    private boolean constantTimeEquals(String left, String right) {
        if (left == null || right == null) return false;
        return MessageDigest.isEqual(
                left.getBytes(StandardCharsets.UTF_8),
                right.getBytes(StandardCharsets.UTF_8)
        );
    }

    public record Issue(boolean sent, String token, long retryAfterSeconds, String status, String email) {}

    public record VerificationResult(String status, User user, boolean welcomeSent) {
        static VerificationResult success(User user, boolean welcomeSent) {
            return new VerificationResult("SUCCESS", user, welcomeSent);
        }

        static VerificationResult invalid(String status) {
            return new VerificationResult(status, null, false);
        }
    }
}
