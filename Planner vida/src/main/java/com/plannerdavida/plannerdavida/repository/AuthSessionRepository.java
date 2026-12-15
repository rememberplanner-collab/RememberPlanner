package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.AuthSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

public interface AuthSessionRepository extends JpaRepository<AuthSession, String> {
    @Transactional
    void deleteByExpiresAtBefore(Instant now);
}
