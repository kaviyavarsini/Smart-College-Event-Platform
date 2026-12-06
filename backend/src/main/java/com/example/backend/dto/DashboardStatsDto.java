package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardStatsDto {
    private long totalEvents;
    private long totalStudents;
    private long totalColleges;
    private Double totalRevenue;
    private long vegCount;
    private long nonVegCount;
    private List<StudentRegistrationDto> recentRegistrations;
    private List<StaffAssignmentDto> recentAssignments;
}
