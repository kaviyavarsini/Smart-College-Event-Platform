package com.example.backend.service.impl;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.UserDto;
import com.example.backend.dto.UserLoginRequest;
import com.example.backend.dto.UserRegistrationRequest;
import com.example.backend.entity.PasswordResetOtp;
import com.example.backend.entity.User;
import com.example.backend.exception.DuplicateEmailException;
import com.example.backend.exception.InvalidCredentialsException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.PasswordResetOtpRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.JwtUtil;
import com.example.backend.service.EmailService;
import com.example.backend.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
public class UserServiceImpl implements UserService {

    private static final Logger log = LoggerFactory.getLogger(UserServiceImpl.class);
    private static final String PURPOSE_PWD_RESET = "USER_PWD_RESET";

    private final UserRepository userRepository;
    private final PasswordResetOtpRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailService emailService;
    private final SecureRandom secureRandom = new SecureRandom();

    public UserServiceImpl(UserRepository userRepository,
                           PasswordResetOtpRepository otpRepository,
                           PasswordEncoder passwordEncoder,
                           JwtUtil jwtUtil,
                           EmailService emailService) {
        this.userRepository = userRepository;
        this.otpRepository = otpRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.emailService = emailService;
    }

    @Override
    @Transactional
    public ApiResponse register(UserRegistrationRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException("Email is already registered.");
        }

        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        User user = User.builder()
                .name(request.getName().trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(request.getPassword()))
                .build();

        userRepository.save(user);
        return new ApiResponse("Registration successful. You can now login.", true);
    }

    @Override
    public AuthResponse login(UserLoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        String token = jwtUtil.generateToken(user.getEmail(), user.getName(), user.getId(), user.getRole());

        return AuthResponse.builder()
                .message("Login successful")
                .token(token)
                .tokenType("Bearer")
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole())
                .build();
    }

    @Override
    @Transactional
    public ApiResponse sendForgotPasswordOtp(String email) {
        String normalizedEmail = email.trim().toLowerCase();

        if (!userRepository.existsByEmail(normalizedEmail)) {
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
        log.info("User password reset OTP for {}: {}. Sent: {}", normalizedEmail, otp, sent);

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

        User user = userRepository.findByEmail(normalizedEmail)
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

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        otpRepository.deleteByEmailAndPurpose(normalizedEmail, PURPOSE_PWD_RESET);

        return new ApiResponse("Password has been reset successfully. Please login with your new password.", true);
    }

    @Override
    public UserDto getProfile(String email) {
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return UserDto.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole())
                .build();
    }
}
