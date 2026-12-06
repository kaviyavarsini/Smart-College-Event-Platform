package com.example.backend.controller;

import com.example.backend.dto.*;
import com.example.backend.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/admin/login")
    public ResponseEntity<ApiResponse> loginAdmin(@Valid @RequestBody AdminLoginRequest request) {
        ApiResponse response = authService.sendLoginOtp(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/admin/verify-otp")
    public ResponseEntity<AuthResponse> verifyAdminLoginOtp(@Valid @RequestBody VerifyOtpRequest request) {
        AuthResponse response = authService.verifyLoginOtp(request.getEmail(), request.getOtp());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    public ResponseEntity<AdminDto> getCurrentAdmin(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        AdminDto adminDto = authService.getCurrentAdmin(authentication.getName());
        return ResponseEntity.ok(adminDto);
    }

    @PostMapping("/forgot-password/send-otp")
    public ResponseEntity<ApiResponse> sendPasswordResetOtp(@Valid @RequestBody ForgotPasswordRequest request) {
        ApiResponse response = authService.sendPasswordResetOtp(request.getEmail());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/forgot-password/verify-otp")
    public ResponseEntity<ApiResponse> verifyPasswordResetOtp(@Valid @RequestBody VerifyOtpRequest request) {
        ApiResponse response = authService.verifyPasswordResetOtp(request.getEmail(), request.getOtp());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/forgot-password/reset-password")
    public ResponseEntity<ApiResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        ApiResponse response = authService.resetPassword(request);
        return ResponseEntity.ok(response);
    }
}
