package com.example.backend.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class IntercollegiateEventDto {
    private Long id;
    private String eventName;
    private String eventDate;
    private String eventTime;
    private String reportingTime;
    private String venue;
    private String location;
    private String description;
}
