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
public class PublishWinnersRequestDto {
    private Long eventId;
    private Integer topCount; // 1, 3, 5, or custom N
    private List<WinnerItemRequestDto> customWinners; // Optional overrides
}
