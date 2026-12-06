package com.example.backend.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AssignStaffRequest {

    @NotNull(message = "Staff ID is required")
    private Long staffId;

    @NotNull(message = "Event ID is required")
    private Long eventId;

    private String role;
}
