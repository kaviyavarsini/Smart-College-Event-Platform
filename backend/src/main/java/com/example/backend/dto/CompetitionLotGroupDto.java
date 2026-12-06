package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CompetitionLotGroupDto {
    private String lotName;
    private Long eventId;
    private String eventName;
    private String collegeName;
    private String collegeRegistrationId;
    private Double mark;
    private Integer rank;
    private Integer totalMembers;
    private Integer presentCount;
    private Integer absentCount;
    private List<StudentRegistrationDto> members;
}
