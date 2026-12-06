package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.EventDto;
import com.example.backend.dto.ForgotPasswordRequest;
import com.example.backend.dto.ResetPasswordRequest;
import com.example.backend.dto.UserDto;
import com.example.backend.dto.UserLoginRequest;
import com.example.backend.dto.UserRegistrationRequest;
import com.example.backend.dto.VerifyOtpRequest;
import com.example.backend.service.EventService;
import com.example.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/user")
public class UserController {

    private final UserService userService;
    private final EventService eventService;

    public UserController(UserService userService, EventService eventService) {
        this.userService = userService;
        this.eventService = eventService;
    }

    // ── Public Auth Endpoints ─────────────────────────────────────────────────

    @PostMapping("/auth/register")
    public ResponseEntity<ApiResponse> register(@Valid @RequestBody UserRegistrationRequest request) {
        ApiResponse response = userService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/auth/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody UserLoginRequest request) {
        AuthResponse response = userService.login(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/auth/forgot-password/send-otp")
    public ResponseEntity<ApiResponse> sendForgotPasswordOtp(@Valid @RequestBody ForgotPasswordRequest request) {
        ApiResponse response = userService.sendForgotPasswordOtp(request.getEmail());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/auth/forgot-password/verify-otp")
    public ResponseEntity<ApiResponse> verifyForgotPasswordOtp(@Valid @RequestBody VerifyOtpRequest request) {
        ApiResponse response = userService.verifyForgotPasswordOtp(request.getEmail(), request.getOtp());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/auth/forgot-password/reset-password")
    public ResponseEntity<ApiResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        ApiResponse response = userService.resetPassword(
                request.getEmail(),
                request.getOtp(),
                request.getNewPassword(),
                request.getConfirmPassword()
        );
        return ResponseEntity.ok(response);
    }

    // ── Protected User Endpoints ──────────────────────────────────────────────

    @GetMapping("/me")
    public ResponseEntity<UserDto> getProfile(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        UserDto dto = userService.getProfile(authentication.getName());
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/events")
    public ResponseEntity<List<EventDto>> getEvents() {
        List<EventDto> events = eventService.getAllEvents();
        return ResponseEntity.ok(events);
    }
}
