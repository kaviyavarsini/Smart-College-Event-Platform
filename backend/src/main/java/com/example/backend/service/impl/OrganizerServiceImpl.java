package com.example.backend.service.impl;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.OrganizerDto;
import com.example.backend.dto.OrganizerLoginRequest;
import com.example.backend.dto.OrganizerRegistrationRequest;
import com.example.backend.entity.Organizer;
import com.example.backend.entity.PasswordResetOtp;
import com.example.backend.entity.Staff;
import com.example.backend.exception.DuplicateEmailException;
import com.example.backend.exception.InvalidCredentialsException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.OrganizerRepository;
import com.example.backend.repository.PasswordResetOtpRepository;
import com.example.backend.repository.StaffRepository;
import com.example.backend.security.JwtUtil;
import com.example.backend.service.EmailService;
import com.example.backend.service.OrganizerService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
public class OrganizerServiceImpl implements OrganizerService {

    private static final Logger log = LoggerFactory.getLogger(OrganizerServiceImpl.class);
    private static final String PURPOSE_LOGIN = "ORG_LOGIN_OTP";
    private static final String PURPOSE_PWD_RESET = "ORG_PWD_RESET";

    private final OrganizerRepository organizerRepository;
    private final StaffRepository staffRepository;
    private final PasswordResetOtpRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailService emailService;
    private final SecureRandom secureRandom = new SecureRandom();

    public OrganizerServiceImpl(OrganizerRepository organizerRepository,
            StaffRepository staffRepository,
            PasswordResetOtpRepository otpRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            EmailService emailService) {
        this.organizerRepository = organizerRepository;
        this.staffRepository = staffRepository;
        this.otpRepository = otpRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.emailService = emailService;
    }

    @Override
    @Transactional
    public ApiResponse register(OrganizerRegistrationRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        // 1. Verify if the email is assigned as staff
        Staff staff = staffRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Only assigned staff members can register as an Organizer."));

        if (!staff.isAssigned()) {
            throw new IllegalArgumentException(
                    "You have not been assigned to any events yet. Only assigned staff can register.");
        }

        // 2. Check if already registered
        if (organizerRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateEmailException("An organizer account with this email already exists.");
        }

        // 3. Check passwords
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        Organizer organizer = Organizer.builder()
                .staff(staff)
                .name(request.getName().trim())
                .email(normalizedEmail)
                .role("ROLE_ORGANIZER")
                .password(passwordEncoder.encode(request.getPassword()))
                .build();

        organizerRepository.save(organizer);

        return new ApiResponse("Organizer registered successfully. You can now login.", true);
    }

    @Override
    @Transactional
    public ApiResponse sendLoginOtp(OrganizerLoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        Organizer organizer = organizerRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), organizer.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        int randomPin = 100000 + secureRandom.nextInt(900000);
        String otp = String.valueOf(randomPin);

        otpRepository.deleteByEmailAndPurpose(normalizedEmail, PURPOSE_LOGIN);

        PasswordResetOtp loginOtp = PasswordResetOtp.builder()
                .email(normalizedEmail)
                .otp(otp)
                .expiryTime(LocalDateTime.now().plusMinutes(5))
                .verified(false)
                .purpose(PURPOSE_LOGIN)
                .build();
        otpRepository.save(loginOtp);

        boolean sent = emailService.sendLoginOtpEmail(normalizedEmail, otp);
        log.info("Organizer login OTP for {}: {}. Sent: {}", normalizedEmail, otp, sent);

        return new ApiResponse("Login OTP sent successfully. Please check your email.", true);
    }

    @Override
    @Transactional
    public AuthResponse verifyLoginOtp(String email, String otp) {
        String normalizedEmail = email.trim().toLowerCase();
        String normalizedOtp = otp != null ? otp.trim() : "";

        Organizer organizer = organizerRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Organizer not found"));

        PasswordResetOtp loginOtp = otpRepository
                .findTopByEmailAndPurposeOrderByCreatedAtDesc(normalizedEmail, PURPOSE_LOGIN)
                .orElseThrow(() -> new IllegalArgumentException("No login OTP found for this email."));

        if (loginOtp.getExpiryTime().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("OTP has expired. Please log in again.");
        }

        if (!loginOtp.getOtp().equals(normalizedOtp)) {
            throw new IllegalArgumentException("Invalid OTP. Please check and try again.");
        }

        otpRepository.delete(loginOtp);

        String role = organizer.getRole();
        if (role == null || role.trim().isEmpty()) {
            role = "ROLE_ORGANIZER";
        } else if (!role.startsWith("ROLE_")) {
            role = "ROLE_" + role.toUpperCase();
        }

        String token = jwtUtil.generateToken(organizer.getEmail(), organizer.getName(), organizer.getId(), role);

        return AuthResponse.builder()
                .message("Login verified successfully")
                .token(token)
                .tokenType("Bearer")
                .id(organizer.getId())
                .name(organizer.getName())
                .email(organizer.getEmail())
                .role(role)
                .build();
    }

    @Override
    public AuthResponse login(OrganizerLoginRequest request) {
        // Legacy direct login — kept for backward compatibility
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        Organizer organizer = organizerRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), organizer.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        String role = organizer.getRole();
        if (role == null || role.trim().isEmpty()) {
            role = "ROLE_ORGANIZER";
        } else if (!role.startsWith("ROLE_")) {
            role = "ROLE_" + role.toUpperCase();
        }

        String token = jwtUtil.generateToken(organizer.getEmail(), organizer.getName(), organizer.getId(), role);

        return AuthResponse.builder()
                .message("Login successful")
                .token(token)
                .tokenType("Bearer")
                .id(organizer.getId())
                .name(organizer.getName())
                .email(organizer.getEmail())
                .role(role)
                .build();
    }

    @Override
    public OrganizerDto getProfile(String email) {
        Organizer organizer = organizerRepository.findByEmailIgnoreCase(email.trim().toLowerCase())
                .orElseThrow(() -> new ResourceNotFoundException("Organizer not found"));

        return OrganizerDto.builder()
                .id(organizer.getId())
                .staffId(organizer.getStaff() != null ? organizer.getStaff().getId() : null)
                .name(organizer.getName())
                .email(organizer.getEmail())
                .role(organizer.getRole())
                .createdAt(organizer.getCreatedAt())
                .build();
    }

    @Override
    @Transactional
    public ApiResponse sendForgotPasswordOtp(String email) {
        String normalizedEmail = email.trim().toLowerCase();

        if (!organizerRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ResourceNotFoundException("Email is not registered.");
        }

        int randomPin = 100000 + secureRandom.nextInt(900000);
        String otp = String.valueOf(randomPin);

        otpRepository.deleteByEmailAndPurpose(normalizedEmail, PURPOSE_PWD_RESET);

        PasswordResetOtp resetOtp = PasswordResetOtp.builder()
                .email(normalizedEmail)
                .otp(otp)
                .expiryTime(LocalDateTime.now().plusMinutes(5))
                .verified(false)
                .purpose(PURPOSE_PWD_RESET)
                .build();
        otpRepository.save(resetOtp);

        boolean sent = emailService.sendOtpEmail(normalizedEmail, otp);
        log.info("Organizer password reset OTP for {}: {}. Sent: {}", normalizedEmail, otp, sent);

        return new ApiResponse("A 6-digit OTP has been sent to your email address.", true);
    }

    @Override
    @Transactional
    public ApiResponse verifyForgotPasswordOtp(String email, String otp) {
        String normalizedEmail = email.trim().toLowerCase();
        String normalizedOtp = otp != null ? otp.trim() : "";

        PasswordResetOtp resetOtp = otpRepository
                .findTopByEmailAndPurposeOrderByCreatedAtDesc(normalizedEmail, PURPOSE_PWD_RESET)
                .orElseThrow(() -> new IllegalArgumentException("No OTP request found for this email."));

        if (resetOtp.getExpiryTime().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("OTP has expired. Please request a new OTP.");
        }

        if (!resetOtp.getOtp().equals(normalizedOtp)) {
            throw new IllegalArgumentException("Invalid OTP. Please check and try again.");
        }

        resetOtp.setVerified(true);
        otpRepository.save(resetOtp);

        return new ApiResponse("OTP verified successfully.", true);
    }

    @Override
    @Transactional
    public ApiResponse resetPassword(String email, String otp, String newPassword, String confirmPassword) {
        String normalizedEmail = email.trim().toLowerCase();
        String normalizedOtp = otp != null ? otp.trim() : "";

        Organizer organizer = organizerRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Email is not registered."));

        PasswordResetOtp resetOtp = otpRepository
                .findTopByEmailAndPurposeOrderByCreatedAtDesc(normalizedEmail, PURPOSE_PWD_RESET)
                .orElseThrow(() -> new IllegalArgumentException("No verified OTP found for this email."));

        if (!resetOtp.isVerified() || !resetOtp.getOtp().equals(normalizedOtp)) {
            throw new IllegalArgumentException("OTP is not verified or invalid.");
        }

        if (resetOtp.getExpiryTime().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("OTP has expired. Please request a new OTP.");
        }

        if (!newPassword.equals(confirmPassword)) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        organizer.setPassword(passwordEncoder.encode(newPassword));
        organizerRepository.save(organizer);

        otpRepository.deleteByEmailAndPurpose(normalizedEmail, PURPOSE_PWD_RESET);

        return new ApiResponse("Password has been reset successfully. Please login with your new password.", true);
    }
}
