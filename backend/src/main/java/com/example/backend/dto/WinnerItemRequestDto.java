package com.example.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WinnerItemRequestDto {
    private String lotName;
    private Integer rank;
    private String prizeTitle;
    private Double mark;
}
