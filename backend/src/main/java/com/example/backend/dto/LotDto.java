package com.example.backend.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LotDto {
    private Long id;
    private String name;
    private String assignedCollegeRegistrationId;
    /** "AVAILABLE" or "ASSIGNED" */
    private String status;
    private LocalDateTime createdAt;
}
