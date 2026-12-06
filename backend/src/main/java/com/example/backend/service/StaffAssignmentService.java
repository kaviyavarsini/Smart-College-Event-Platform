package com.example.backend.service;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.AssignStaffRequest;
import com.example.backend.dto.StaffAssignmentDto;

import java.util.List;

public interface StaffAssignmentService {
    StaffAssignmentDto assignStaff(AssignStaffRequest request);
    List<StaffAssignmentDto> getAllAssignments();
    List<StaffAssignmentDto> getAssignmentsByEventId(Long eventId);
    ApiResponse removeAssignment(Long assignmentId);
}
