package com.example.backend.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AttendanceRecordDto {
    private Long id;
    private String token;

    private Long studentRegistrationId;
    private String studentName;
    private String rollNumber;
    private String email;
    private String college;
    private String department;
    private String lotName;

    private Long eventId;
    private String eventName;

    private String attendanceStatus; // "PRESENT", "PENDING"
    private LocalDateTime attendanceTime;
    private String formattedAttendanceTime;

    private String markedByOrganizerEmail;
    private Double mark;
}
