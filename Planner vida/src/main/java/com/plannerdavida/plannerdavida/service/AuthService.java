package com.plannerdavida.plannerdavida.service;

import com.plannerdavida.plannerdavida.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Service
public class AuthService {
    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserService users;
    private final SessionService sessions;
    private final EmailVerificationService verification;
    private final RestClient restClient = RestClient.create();

    @Value("${app.google.client-id:}")
    private String googleClientId;

    public AuthService(
            UserService users,
            SessionService sessions,
            EmailVerificationService verification
    ) {
        this.users = users;
        this.sessions = sessions;
        this.verification = verification;
    }

    public LoginAttempt login(String email, String password, boolean rememberMe) {
        UserService.AuthenticationResult result = users.authenticate(email, password);

        if (result != UserService.AuthenticationResult.SUCCESS) {
            return new LoginAttempt(result.name(), null, null);
        }

        User user = users.findByEmail(email);
        if (user != null && !user.isEmailVerified()) {
            return requestVerification(user);
        }

        return success(user, rememberMe);
    }

    public LoginAttempt register(String name, String email, String password) {
        try {
            User user = users.register(name, email, password);
            return requestVerification(user);
        } catch (IllegalArgumentException ex) {
            return new LoginAttempt(ex.getMessage(), null, null);
        }
    }

    public LoginAttempt loginWithGoogle(String credential, boolean rememberMe) {
        if (googleClientId == null || googleClientId.isBlank()) {
            return new LoginAttempt("GOOGLE_NOT_CONFIGURED", null, null);
        }

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> payload = restClient.get()
                    .uri("https://oauth2.googleapis.com/tokeninfo?id_token={credential}", credential)
                    .retrieve()
                    .body(Map.class);

            if (payload == null) {
                return new LoginAttempt("INVALID_GOOGLE_TOKEN", null, null);
            }

            String audience = String.valueOf(payload.getOrDefault("aud", ""));
            String issuer = String.valueOf(payload.getOrDefault("iss", ""));
            String email = String.valueOf(payload.getOrDefault("email", ""));
            String subject = String.valueOf(payload.getOrDefault("sub", ""));
            String name = String.valueOf(payload.getOrDefault("name", ""));
            boolean emailVerifiedByGoogle = Boolean.parseBoolean(
                    String.valueOf(payload.getOrDefault("email_verified", "false"))
            );

            if (!googleClientId.equals(audience)
                    || !("accounts.google.com".equals(issuer) || "https://accounts.google.com".equals(issuer))
                    || subject.isBlank()
                    || email.isBlank()
                    || !emailVerifiedByGoogle) {
                log.warn("Token do Google rejeitado. aud confere com GOOGLE_CLIENT_ID? {} | iss={} | email_verified={}",
                        googleClientId.equals(audience), issuer, emailVerifiedByGoogle);
                return new LoginAttempt("INVALID_GOOGLE_TOKEN", null, null);
            }

            UserService.GoogleUserResult googleUser =
                    users.findOrCreateGoogleUser(name, email, subject);

            User user = googleUser.user();

            // Primeiro cadastro Google: exige confirmação do e-mail com o código
            // enviado pela Rê.Member antes de liberar o planner.
            if (!user.isEmailVerified()) {
                return requestVerification(user);
            }

            return success(user, rememberMe);
        } catch (Exception ex) {
            log.error("Falha no login com Google", ex);
            return new LoginAttempt("INVALID_GOOGLE_TOKEN", null, null);
        }
    }

    public LoginAttempt verifyEmail(String token, String code, boolean rememberMe) {
        EmailVerificationService.VerificationResult result = verification.verify(token, code);
        if (!"SUCCESS".equals(result.status()) || result.user() == null) {
            return new LoginAttempt(result.status(), null, null);
        }
        return success(result.user(), rememberMe);
    }

    public LoginAttempt resendVerification(String token) {
        EmailVerificationService.Issue issue = verification.resend(token);
        VerificationChallenge challenge = new VerificationChallenge(
                issue.token(),
                issue.email(),
                issue.retryAfterSeconds()
        );
        return new LoginAttempt(issue.status(), null, challenge);
    }

    public String googleClientId() {
        return googleClientId == null ? "" : googleClientId;
    }

    private LoginAttempt requestVerification(User user) {
        EmailVerificationService.Issue issue = verification.issue(user);
        if (!issue.sent() || issue.token() == null) {
            return new LoginAttempt(issue.status(), null, null);
        }

        return new LoginAttempt(
                "VERIFICATION_REQUIRED",
                null,
                new VerificationChallenge(issue.token(), user.getEmail(), issue.retryAfterSeconds())
        );
    }

    private LoginAttempt success(User user, boolean rememberMe) {
        if (user == null) {
            return new LoginAttempt("USER_NOT_FOUND", null, null);
        }

        String token = sessions.create(user, rememberMe);
        return new LoginAttempt(
                UserService.AuthenticationResult.SUCCESS.name(),
                new LoginResult(token, user.getId(), user.getName(), user.getEmail()),
                null
        );
    }

    public Long validate(String token) {
        return sessions.validate(token);
    }

    public void logout(String token) {
        sessions.logout(token);
    }

    public record LoginResult(String token, Long userId, String name, String email) {}
    public record VerificationChallenge(String token, String email, long retryAfterSeconds) {}
    public record LoginAttempt(String status, LoginResult result, VerificationChallenge verification) {}
}
