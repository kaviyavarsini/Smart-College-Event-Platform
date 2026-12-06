package com.example.backend.controller;

import com.example.backend.dto.AdminDto;
import com.example.backend.dto.DashboardStatsDto;
import com.example.backend.service.AuthService;
import com.example.backend.service.DashboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminDashboardController {

    private final AuthService authService;
    private final DashboardService dashboardService;

    public AdminDashboardController(AuthService authService, DashboardService dashboardService) {
        this.authService = authService;
        this.dashboardService = dashboardService;
    }

    @GetMapping("/dashboard/stats")
    public ResponseEntity<DashboardStatsDto> getDashboardStats() {
        DashboardStatsDto stats = dashboardService.getDashboardStats();
        return ResponseEntity.ok(stats);
    }

    @GetMapping("/dashboard/summary")
    public ResponseEntity<Map<String, Object>> getDashboardSummary(Authentication authentication) {
        AdminDto admin = authService.getCurrentAdmin(authentication.getName());

        Map<String, Object> summary = new HashMap<>();
        summary.put("admin", admin);
        summary.put("status", "SYSTEM_ONLINE");
        summary.put("activeModule", "Admin Management Module");
        summary.put("message", "Welcome to Smart College Event Platform Admin Portal");

        return ResponseEntity.ok(summary);
    }
}
