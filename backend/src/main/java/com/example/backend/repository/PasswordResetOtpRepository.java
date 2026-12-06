package com.example.backend.repository;

import com.example.backend.entity.PasswordResetOtp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PasswordResetOtpRepository extends JpaRepository<PasswordResetOtp, Long> {
    Optional<PasswordResetOtp> findTopByEmailOrderByCreatedAtDesc(String email);
    Optional<PasswordResetOtp> findTopByEmailAndPurposeOrderByCreatedAtDesc(String email, String purpose);
    void deleteByEmail(String email);
    void deleteByEmailAndPurpose(String email, String purpose);
}
