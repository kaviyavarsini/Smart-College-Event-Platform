package com.example.backend.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AttendanceScanResponseDto {
    private boolean success;
    private String message;

    private Long attendanceId;
    private String token;

    // Participant details
    private Long studentRegistrationId;
    private String studentName;
    private String rollNumber;
    private String email;
    private String college;
    private String department;
    private String lotName;

    // Event details
    private Long eventId;
    private String eventName;
    private String competitionName;

    // Verification & Attendance status
    private String attendanceStatus; // "PRESENT"
    private LocalDateTime attendanceTime;
    private String scanTime; // Formatted date/time string

    // Organizer details
    private String markedByOrganizerEmail;
    private String organizerName;
}
