package com.example.backend.service.impl;

import com.example.backend.dto.AdminDto;
import com.example.backend.dto.AdminLoginRequest;
import com.example.backend.dto.AdminRegistrationRequest;
import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.ResetPasswordRequest;
import com.example.backend.entity.Admin;
import com.example.backend.entity.PasswordResetOtp;
import com.example.backend.exception.DuplicateEmailException;
import com.example.backend.exception.InvalidCredentialsException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.AdminRepository;
import com.example.backend.repository.PasswordResetOtpRepository;
import com.example.backend.security.JwtUtil;
import com.example.backend.service.AuthService;
import com.example.backend.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
public class AuthServiceImpl implements AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthServiceImpl.class);

    private final AdminRepository adminRepository;
    private final PasswordResetOtpRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailService emailService;
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthServiceImpl(AdminRepository adminRepository,
                           PasswordResetOtpRepository otpRepository,
                           PasswordEncoder passwordEncoder,
                           JwtUtil jwtUtil,
                           EmailService emailService) {
        this.adminRepository = adminRepository;
        this.otpRepository = otpRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.emailService = emailService;
    }

    @Override
    @Transactional
    public ApiResponse register(AdminRegistrationRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (adminRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException("Email is already registered.");
        }

        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        Admin admin = Admin.builder()
                .name(request.getName().trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(request.getPassword()))
                .build();

        adminRepository.save(admin);

        return new ApiResponse("Admin registered successfully", true);
    }

    @Override
    public AuthResponse login(AdminLoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        Admin admin = adminRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), admin.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        String token = jwtUtil.generateToken(admin.getEmail(), admin.getName(), admin.getId(), "ROLE_ADMIN");

        return AuthResponse.builder()
                .message("Login successful")
                .token(token)
                .tokenType("Bearer")
                .id(admin.getId())
                .name(admin.getName())
                .email(admin.getEmail())
                .role("ROLE_ADMIN")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse sendLoginOtp(AdminLoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        Admin admin = adminRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), admin.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        // Generate a 6-digit secure numeric OTP
        int randomPin = 100000 + secureRandom.nextInt(900000);
        String otp = String.valueOf(randomPin);

        otpRepository.deleteByEmailAndPurpose(normalizedEmail, "LOGIN_OTP");

        // Save new OTP record with 5-minute expiry
        PasswordResetOtp loginOtp = PasswordResetOtp.builder()
                .email(normalizedEmail)
                .otp(otp)
                .expiryTime(LocalDateTime.now().plusMinutes(5))
                .verified(false)
                .purpose("LOGIN_OTP")
                .build();
        otpRepository.save(loginOtp);

        boolean emailSent = emailService.sendLoginOtpEmail(normalizedEmail, otp);
        log.info("Login OTP generated for {}: {}. Email sent status: {}", normalizedEmail, otp, emailSent);

        return new ApiResponse("Login OTP sent successfully. Please check your email.", true);
    }

    @Override
    @Transactional
    public AuthResponse verifyLoginOtp(String email, String otp) {
        String normalizedEmail = email.trim().toLowerCase();
        String normalizedOtp = otp != null ? otp.trim() : "";

        Admin admin = adminRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Admin not found"));

        PasswordResetOtp loginOtp = otpRepository.findTopByEmailAndPurposeOrderByCreatedAtDesc(normalizedEmail, "LOGIN_OTP")
                .orElseThrow(() -> new IllegalArgumentException("No login OTP request found for this email."));

        if (loginOtp.getExpiryTime().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("OTP has expired. Please log in again.");
        }

        if (!loginOtp.getOtp().equals(normalizedOtp)) {
            throw new IllegalArgumentException("Invalid OTP. Please check and try again.");
        }

        loginOtp.setVerified(true);
        otpRepository.delete(loginOtp); // Cleanup once used

        String token = jwtUtil.generateToken(admin.getEmail(), admin.getName(), admin.getId(), "ROLE_ADMIN");

        return AuthResponse.builder()
                .message("Login verified successfully")
                .token(token)
                .tokenType("Bearer")
                .id(admin.getId())
                .name(admin.getName())
                .email(admin.getEmail())
                .role("ROLE_ADMIN")
                .build();
    }

    @Override
    public AdminDto getCurrentAdmin(String email) {
        String normalizedEmail = email.trim().toLowerCase();
        Admin admin = adminRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Admin profile not found"));

        return AdminDto.builder()
                .id(admin.getId())
                .name(admin.getName())
                .email(admin.getEmail())
                .createdAt(admin.getCreatedAt())
                .build();
    }

    @Override
    @Transactional
    public ApiResponse sendPasswordResetOtp(String email) {
        String normalizedEmail = email.trim().toLowerCase();

        // 3. Check whether the email exists in the database
        if (!adminRepository.existsByEmail(normalizedEmail)) {
            // "If the email is not registered, display: Email is not registered."
            throw new ResourceNotFoundException("Email is not registered.");
        }

        // Generate a 6-digit secure numeric OTP
        int randomPin = 100000 + secureRandom.nextInt(900000);
        String otp = String.valueOf(randomPin);

        // Delete any existing OTP records for this email
        otpRepository.deleteByEmailAndPurpose(normalizedEmail, "PASSWORD_RESET");

        // Save new OTP record with 5-minute expiry
        PasswordResetOtp resetOtp = PasswordResetOtp.builder()
                .email(normalizedEmail)
                .otp(otp)
                .expiryTime(LocalDateTime.now().plusMinutes(5))
                .verified(false)
                .purpose("PASSWORD_RESET")
                .build();
        otpRepository.save(resetOtp);

        // Send OTP to email
        boolean emailSent = emailService.sendOtpEmail(normalizedEmail, otp);
        log.info("OTP generated for {}: {}. Email sent status: {}", normalizedEmail, otp, emailSent);

        return new ApiResponse("A 6-digit OTP has been sent to your email address.", true);
    }

    @Override
    @Transactional
    public ApiResponse verifyPasswordResetOtp(String email, String otp) {
        String normalizedEmail = email.trim().toLowerCase();
        String normalizedOtp = otp != null ? otp.trim() : "";

        PasswordResetOtp resetOtp = otpRepository.findTopByEmailAndPurposeOrderByCreatedAtDesc(normalizedEmail, "PASSWORD_RESET")
                .orElseThrow(() -> new IllegalArgumentException("No OTP request found for this email."));

        if (resetOtp.getExpiryTime().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("OTP has expired. Please request a new OTP.");
        }

        if (!resetOtp.getOtp().equals(normalizedOtp)) {
            throw new IllegalArgumentException("Invalid OTP. Please check and try again.");
        }

        // Mark OTP as verified
        resetOtp.setVerified(true);
        otpRepository.save(resetOtp);

        return new ApiResponse("OTP verified successfully.", true);
    }

    @Override
    @Transactional
    public ApiResponse resetPassword(ResetPasswordRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        String normalizedOtp = request.getOtp() != null ? request.getOtp().trim() : "";

        Admin admin = adminRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Email is not registered."));

        PasswordResetOtp resetOtp = otpRepository.findTopByEmailAndPurposeOrderByCreatedAtDesc(normalizedEmail, "PASSWORD_RESET")
                .orElseThrow(() -> new IllegalArgumentException("No verified OTP found for this email."));

        if (!resetOtp.isVerified() || !resetOtp.getOtp().equals(normalizedOtp)) {
            throw new IllegalArgumentException("OTP is not verified or invalid.");
        }

        if (resetOtp.getExpiryTime().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("OTP has expired. Please request a new OTP.");
        }

        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        // Update admin password in database
        admin.setPassword(passwordEncoder.encode(request.getNewPassword()));
        adminRepository.save(admin);

        // Invalidate the OTP to prevent reuse
        otpRepository.deleteByEmailAndPurpose(normalizedEmail, "PASSWORD_RESET");

        return new ApiResponse("Password has been reset successfully. Please login with your new password.", true);
    }
}
