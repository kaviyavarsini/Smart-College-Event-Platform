package com.example.backend.service;

import com.example.backend.dto.AdminLoginRequest;
import com.example.backend.dto.AdminRegistrationRequest;
import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AuthResponse;
import com.example.backend.entity.Admin;
import com.example.backend.exception.DuplicateEmailException;
import com.example.backend.exception.InvalidCredentialsException;
import com.example.backend.repository.AdminRepository;
import com.example.backend.repository.PasswordResetOtpRepository;
import com.example.backend.security.JwtUtil;
import com.example.backend.service.EmailService;
import com.example.backend.service.impl.AuthServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AdminRepository adminRepository;

    @Mock
    private PasswordResetOtpRepository otpRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtUtil jwtUtil;

    @Mock
    private EmailService emailService;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthServiceImpl(adminRepository, otpRepository, passwordEncoder, jwtUtil, emailService);
    }

    @Test
    void testRegister_Success() {
        AdminRegistrationRequest request = AdminRegistrationRequest.builder()
                .name("Test Admin")
                .email("testadmin@college.edu")
                .password("securePass123")
                .confirmPassword("securePass123")
                .build();

        when(adminRepository.existsByEmail("testadmin@college.edu")).thenReturn(false);
        when(passwordEncoder.encode("securePass123")).thenReturn("$2a$10$hashedPasswordHere");

        ApiResponse response = authService.register(request);

        assertNotNull(response);
        assertTrue(response.isSuccess());
        assertEquals("Admin registered successfully", response.getMessage());

        ArgumentCaptor<Admin> adminCaptor = ArgumentCaptor.forClass(Admin.class);
        verify(adminRepository).save(adminCaptor.capture());

        Admin savedAdmin = adminCaptor.getValue();
        assertEquals("Test Admin", savedAdmin.getName());
        assertEquals("testadmin@college.edu", savedAdmin.getEmail());
        assertEquals("$2a$10$hashedPasswordHere", savedAdmin.getPassword());
    }

    @Test
    void testRegister_DuplicateEmail_ThrowsException() {
        AdminRegistrationRequest request = AdminRegistrationRequest.builder()
                .name("Admin Two")
                .email("duplicate@college.edu")
                .password("password123")
                .confirmPassword("password123")
                .build();

        when(adminRepository.existsByEmail("duplicate@college.edu")).thenReturn(true);

        assertThrows(DuplicateEmailException.class, () -> authService.register(request));
        verify(adminRepository, never()).save(any(Admin.class));
    }

    @Test
    void testRegister_PasswordMismatch_ThrowsException() {
        AdminRegistrationRequest request = AdminRegistrationRequest.builder()
                .name("Admin Three")
                .email("admin3@college.edu")
                .password("password123")
                .confirmPassword("password999")
                .build();

        when(adminRepository.existsByEmail("admin3@college.edu")).thenReturn(false);

        assertThrows(IllegalArgumentException.class, () -> authService.register(request));
        verify(adminRepository, never()).save(any(Admin.class));
    }

    @Test
    void testLogin_Success() {
        AdminLoginRequest request = AdminLoginRequest.builder()
                .email("admin@college.edu")
                .password("correctPassword")
                .build();

        Admin admin = Admin.builder()
                .id(1L)
                .name("Super Admin")
                .email("admin@college.edu")
                .password("$2a$10$encodedHash")
                .build();

        when(adminRepository.findByEmail("admin@college.edu")).thenReturn(Optional.of(admin));
        when(passwordEncoder.matches("correctPassword", "$2a$10$encodedHash")).thenReturn(true);
        when(jwtUtil.generateToken("admin@college.edu", "Super Admin", 1L, "ROLE_ADMIN")).thenReturn("mocked.jwt.token");

        AuthResponse response = authService.login(request);

        assertNotNull(response);
        assertEquals("Login successful", response.getMessage());
        assertEquals("mocked.jwt.token", response.getToken());
        assertEquals("Super Admin", response.getName());
        assertEquals("admin@college.edu", response.getEmail());
        assertEquals(1L, response.getId());
    }

    @Test
    void testLogin_WrongPassword_ThrowsException() {
        AdminLoginRequest request = AdminLoginRequest.builder()
                .email("admin@college.edu")
                .password("wrongPassword")
                .build();

        Admin admin = Admin.builder()
                .id(1L)
                .name("Super Admin")
                .email("admin@college.edu")
                .password("$2a$10$encodedHash")
                .build();

        when(adminRepository.findByEmail("admin@college.edu")).thenReturn(Optional.of(admin));
        when(passwordEncoder.matches("wrongPassword", "$2a$10$encodedHash")).thenReturn(false);

        assertThrows(InvalidCredentialsException.class, () -> authService.login(request));
    }

    @Test
    void testLogin_EmailNotFound_ThrowsException() {
        AdminLoginRequest request = AdminLoginRequest.builder()
                .email("unknown@college.edu")
                .password("somePassword")
                .build();

        when(adminRepository.findByEmail("unknown@college.edu")).thenReturn(Optional.empty());

        assertThrows(InvalidCredentialsException.class, () -> authService.login(request));
    }
}
