package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findFirstByEmailIgnoreCase(String email);
    Optional<User> findFirstByGoogleSubject(String googleSubject);
    Optional<User> findFirstByEmailVerificationTokenHash(String tokenHash);
}
