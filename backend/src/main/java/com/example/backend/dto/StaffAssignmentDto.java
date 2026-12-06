package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffAssignmentDto {
    private Long id;
    private Long staffId;
    private String staffName;
    private String staffEmail;
    private String staffPhone;
    private Long eventId;
    private String eventName;
    private String eventVenue;
    private String eventTime;
    private String eventDate;
    private String role;
    private LocalDateTime assignedAt;
    private boolean emailSent;
}
