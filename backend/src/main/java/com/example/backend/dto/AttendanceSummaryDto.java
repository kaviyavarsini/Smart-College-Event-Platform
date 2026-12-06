package com.example.backend.dto;

import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AttendanceSummaryDto {
    private long totalRegistered;
    private long totalPresent;
    private long totalPending;
    private List<AttendanceRecordDto> records;
}
