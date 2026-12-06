package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.ForgotPasswordRequest;
import com.example.backend.dto.OrganizerDto;
import com.example.backend.dto.OrganizerLoginRequest;
import com.example.backend.dto.OrganizerRegistrationRequest;
import com.example.backend.dto.ResetPasswordRequest;
import com.example.backend.dto.VerifyOtpRequest;
import com.example.backend.service.OrganizerService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/organizer")
public class OrganizerAuthController {

    private final OrganizerService organizerService;

    public OrganizerAuthController(OrganizerService organizerService) {
        this.organizerService = organizerService;
    }

    // ── Registration ──────────────────────────────────────────────────────────

    @PostMapping("/auth/register")
    public ResponseEntity<ApiResponse> register(@Valid @RequestBody OrganizerRegistrationRequest request) {
        ApiResponse response = organizerService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // ── OTP Login (2-step) ────────────────────────────────────────────────────

    /** Step 1: Validate credentials → send OTP to organizer email */
    @PostMapping("/auth/login")
    public ResponseEntity<ApiResponse> sendLoginOtp(@Valid @RequestBody OrganizerLoginRequest request) {
        ApiResponse response = organizerService.sendLoginOtp(request);
        return ResponseEntity.ok(response);
    }

    /** Step 2: Verify OTP → receive JWT */
    @PostMapping("/auth/verify-otp")
    public ResponseEntity<AuthResponse> verifyLoginOtp(@Valid @RequestBody VerifyOtpRequest request) {
        AuthResponse response = organizerService.verifyLoginOtp(request.getEmail(), request.getOtp());
        return ResponseEntity.ok(response);
    }

    // ── Forgot Password ───────────────────────────────────────────────────────

    @PostMapping("/auth/forgot-password/send-otp")
    public ResponseEntity<ApiResponse> sendForgotPasswordOtp(@Valid @RequestBody ForgotPasswordRequest request) {
        ApiResponse response = organizerService.sendForgotPasswordOtp(request.getEmail());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/auth/forgot-password/verify-otp")
    public ResponseEntity<ApiResponse> verifyForgotPasswordOtp(@Valid @RequestBody VerifyOtpRequest request) {
        ApiResponse response = organizerService.verifyForgotPasswordOtp(request.getEmail(), request.getOtp());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/auth/forgot-password/reset-password")
    public ResponseEntity<ApiResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        ApiResponse response = organizerService.resetPassword(
                request.getEmail(),
                request.getOtp(),
                request.getNewPassword(),
                request.getConfirmPassword()
        );
        return ResponseEntity.ok(response);
    }

    // ── Protected Profile ────────────────────────────────────────────────────

    @GetMapping("/me")
    public ResponseEntity<OrganizerDto> getCurrentOrganizer(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        OrganizerDto dto = organizerService.getProfile(authentication.getName());
        return ResponseEntity.ok(dto);
    }
}
