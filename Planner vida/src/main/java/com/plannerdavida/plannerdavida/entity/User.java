package com.plannerdavida.plannerdavida.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "planner_users")
public class User {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable=false, length=120)
    private String name;

    @Column(nullable=false, unique=true, length=180)
    private String email;

    @Column(name="password_hash", length=500)
    private String passwordHash;

    @Column(name="google_subject", unique=true, length=255)
    private String googleSubject;

    @Column(name="email_verified", nullable=false)
    private boolean emailVerified = true;

    @Column(name="email_verification_token_hash", length=64)
    private String emailVerificationTokenHash;

    @Column(name="email_verification_code_hash", length=64)
    private String emailVerificationCodeHash;

    @Column(name="email_verification_expires_at")
    private LocalDateTime emailVerificationExpiresAt;

    @Column(name="email_verification_attempts", nullable=false)
    private int emailVerificationAttempts;

    @Column(name="email_verification_last_sent_at")
    private LocalDateTime emailVerificationLastSentAt;

    @Column(name="welcome_email_sent", nullable=false)
    private boolean welcomeEmailSent = true;

    public User() {}

    public User(String name, String email) {
        this.name=name;
        this.email=email;
    }

    public Long getId(){return id;}
    public String getName(){return name;}
    public String getEmail(){return email;}
    public String getPasswordHash(){return passwordHash;}
    public boolean isEmailVerified(){return emailVerified;}
    public String getEmailVerificationTokenHash(){return emailVerificationTokenHash;}
    public String getEmailVerificationCodeHash(){return emailVerificationCodeHash;}
    public LocalDateTime getEmailVerificationExpiresAt(){return emailVerificationExpiresAt;}
    public int getEmailVerificationAttempts(){return emailVerificationAttempts;}
    public LocalDateTime getEmailVerificationLastSentAt(){return emailVerificationLastSentAt;}
    public boolean isWelcomeEmailSent(){return welcomeEmailSent;}

    public void setName(String v){name=v;}
    public void setEmail(String v){email=v;}
    public void setPasswordHash(String v){passwordHash=v;}
    public void setGoogleSubject(String v){googleSubject=v;}
    public void setEmailVerified(boolean v){emailVerified=v;}
    public void setEmailVerificationTokenHash(String v){emailVerificationTokenHash=v;}
    public void setEmailVerificationCodeHash(String v){emailVerificationCodeHash=v;}
    public void setEmailVerificationExpiresAt(LocalDateTime v){emailVerificationExpiresAt=v;}
    public void setEmailVerificationAttempts(int v){emailVerificationAttempts=v;}
    public void setEmailVerificationLastSentAt(LocalDateTime v){emailVerificationLastSentAt=v;}
    public void setWelcomeEmailSent(boolean v){welcomeEmailSent=v;}
}
