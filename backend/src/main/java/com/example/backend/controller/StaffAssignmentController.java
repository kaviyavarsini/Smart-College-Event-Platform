package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AssignStaffRequest;
import com.example.backend.dto.StaffAssignmentDto;
import com.example.backend.service.StaffAssignmentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/assignments")
public class StaffAssignmentController {

    private final StaffAssignmentService assignmentService;

    public StaffAssignmentController(StaffAssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @PostMapping
    public ResponseEntity<StaffAssignmentDto> assignStaff(@Valid @RequestBody AssignStaffRequest request) {
        StaffAssignmentDto result = assignmentService.assignStaff(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @GetMapping
    public ResponseEntity<List<StaffAssignmentDto>> getAllAssignments() {
        List<StaffAssignmentDto> list = assignmentService.getAllAssignments();
        return ResponseEntity.ok(list);
    }

    @GetMapping("/event/{eventId}")
    public ResponseEntity<List<StaffAssignmentDto>> getAssignmentsByEvent(@PathVariable Long eventId) {
        List<StaffAssignmentDto> list = assignmentService.getAssignmentsByEventId(eventId);
        return ResponseEntity.ok(list);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> removeAssignment(@PathVariable Long id) {
        ApiResponse response = assignmentService.removeAssignment(id);
        return ResponseEntity.ok(response);
    }
}
