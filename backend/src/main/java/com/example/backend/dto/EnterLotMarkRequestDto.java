package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EnterLotMarkRequestDto {
    private String lotName;
    private Long eventId;
    private String eventName;
    private Double mark;
}
