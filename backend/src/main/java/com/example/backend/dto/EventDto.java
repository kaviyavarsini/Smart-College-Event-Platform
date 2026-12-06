package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EventDto {
    private Long id;
    private String name;
    private String description;
    private String venue;
    private String eventDate;
    private Double registrationFee;
    private String category;
    private Integer maxParticipants;
    
    // Organizer-created event fields
    private String competitionName;
    private String time;
    private String rules;
    private String contactInfo;
    private Long createdByOrganizerId;
    private String organizerName;
    private String organizerEmail;
    private String organizingStaffName;
    private String status;

    private List<StaffDto> assignedStaff;
    private Integer registeredCount;
    private LocalDateTime createdAt;
}
