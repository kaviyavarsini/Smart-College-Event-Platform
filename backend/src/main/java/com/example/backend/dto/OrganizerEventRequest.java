package com.example.backend.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrganizerEventRequest {

    /**
     * Optional: ID of an existing (admin-seeded / pre-created) event that
     * this organizer is publishing details for. When supplied, the backend
     * verifies the organizer is assigned to this event before proceeding.
     */
    private Long eventId;

    @NotBlank(message = "Event Name is required")
    private String name;

    private String description;

    @NotBlank(message = "Venue is required")
    private String venue;

    private String competitionName;

    @NotBlank(message = "Time is required")
    private String time; // Note: NO eventDate

    private String rules;
    private String contactInfo;

    private Double registrationFee;

    private String category;
    private Integer maxParticipants;
    private String organizingStaffName;
}
