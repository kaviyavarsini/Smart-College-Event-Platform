package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateAttendanceRequestDto {
    private Long studentRegistrationId;
    private Long eventId;
    private String eventName;
    private String attendanceStatus; // "Present" or "Absent"
}
