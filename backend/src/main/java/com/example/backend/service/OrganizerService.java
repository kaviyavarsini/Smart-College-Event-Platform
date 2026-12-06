package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.OrganizerDto;
import com.example.backend.dto.OrganizerLoginRequest;
import com.example.backend.dto.OrganizerRegistrationRequest;

public interface OrganizerService {
    ApiResponse register(OrganizerRegistrationRequest request);

    // Step 1: validate credentials, send OTP
    ApiResponse sendLoginOtp(OrganizerLoginRequest request);

    // Step 2: verify OTP, return JWT
    AuthResponse verifyLoginOtp(String email, String otp);

    // Legacy direct login (not used publicly, kept for internal use)
    AuthResponse login(OrganizerLoginRequest request);

    OrganizerDto getProfile(String email);

    // Forgot password flow
    ApiResponse sendForgotPasswordOtp(String email);
    ApiResponse verifyForgotPasswordOtp(String email, String otp);
    ApiResponse resetPassword(String email, String otp, String newPassword, String confirmPassword);
}
