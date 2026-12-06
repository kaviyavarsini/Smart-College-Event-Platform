package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.UserDto;
import com.example.backend.dto.UserLoginRequest;
import com.example.backend.dto.UserRegistrationRequest;

public interface UserService {
    ApiResponse register(UserRegistrationRequest request);
    AuthResponse login(UserLoginRequest request);
    ApiResponse sendForgotPasswordOtp(String email);
    ApiResponse verifyForgotPasswordOtp(String email, String otp);
    ApiResponse resetPassword(String email, String otp, String newPassword, String confirmPassword);
    UserDto getProfile(String email);
}
