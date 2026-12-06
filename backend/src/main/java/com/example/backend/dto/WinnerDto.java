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
public class WinnerDto {
    private Long id;
    private Long eventId;
    private String eventName;
    private String eventCategory;
    private String eventVenue;
    private String eventTime;
    private String lotName;
    private String collegeName;
    private String collegeRegistrationId;
    private Double mark;
    private Integer rank;
    private String prizeTitle;
    private Integer totalMembers;
    private String publishedByAdminEmail;
    private String status;
    private LocalDateTime publishedAt;
    private List<StudentRegistrationDto> members;
}
