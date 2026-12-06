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
public class OrganizerDto {

    private Long id;
    private Long staffId;
    private String name;
    private String email;
    private String role;
    private LocalDateTime createdAt;
}
