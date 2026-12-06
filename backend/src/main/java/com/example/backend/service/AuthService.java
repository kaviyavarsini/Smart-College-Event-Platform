package com.example.backend.service;

import com.example.backend.dto.AdminDto;
import com.example.backend.dto.AdminLoginRequest;
import com.example.backend.dto.AdminRegistrationRequest;
import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.ResetPasswordRequest;

public interface AuthService {
    ApiResponse register(AdminRegistrationRequest request);
    
    // Legacy single-step login (kept for backward compatibility or can be replaced)
    AuthResponse login(AdminLoginRequest request);
    
    // New 2-step Admin Login flow
    ApiResponse sendLoginOtp(AdminLoginRequest request);
    AuthResponse verifyLoginOtp(String email, String otp);

    AdminDto getCurrentAdmin(String email);

    ApiResponse sendPasswordResetOtp(String email);
    ApiResponse verifyPasswordResetOtp(String email, String otp);
    ApiResponse resetPassword(ResetPasswordRequest request);
}
